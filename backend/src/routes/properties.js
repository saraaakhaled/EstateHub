const express = require("express");
const mongoose = require("mongoose");
const { z } = require("zod");
const Property = require("../models/Property");
const { protect, optionalAuth, authorize } = require("../middleware/auth");
const upload = require("../middleware/upload");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const xss = require("xss");
const { saveImage } = require("../utils/storage");

const router = express.Router();

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const TYPES = ["Apartment", "Villa", "House", "Office", "Land", "Chalet"];

// ---- whitelist schemas (anything not listed here is dropped) ----
const base = {
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10).max(5000),
  price: z.coerce.number().min(0),
  propertyType: z.enum(TYPES),
  listingType: z.enum(["Sale", "Rent"]),
  location: z.string().trim().min(2).max(120),
  bedrooms: z.coerce.number().int().min(0).max(50),
  bathrooms: z.coerce.number().int().min(0).max(50),
  area: z.coerce.number().min(0),
  status: z.enum(["Available", "Sold", "Rented"]),
  amenities: z.preprocess(
    (v) => (typeof v === "string" ? v.split(",").filter(Boolean) : v),
    z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(30)
  ),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
};
const createSchema = z.object({ ...base, status: base.status.optional(), amenities: base.amenities.optional(), lat: base.lat.optional(), lng: base.lng.optional() });
const updateSchema = z.object(base).partial();

function toDoc(data) {
  const { lat, lng, ...rest } = data;
  if (lat !== undefined && lng !== undefined) rest.coordinates = { lat, lng };
  return rest;
}

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  type: z.string().optional(),
  listingType: z.enum(["Sale", "Rent"]).optional(),
  location: z.string().trim().max(120).optional(),
  status: z.enum(["Available", "Sold", "Rented"]).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  bedrooms: z.coerce.number().int().min(0).optional(),
  bathrooms: z.coerce.number().int().min(0).optional(),
  amenities: z.string().optional(),
  mine: z.enum(["true", "false"]).optional(),
  sort: z.enum(["newest", "oldest", "price_asc", "price_desc"]).default("newest"),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});
const SORTS = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, price_asc: { price: 1 }, price_desc: { price: -1 } };

// =========================
// List (PUBLIC) - filters + server-side pagination (metadata in headers; body stays an array)
// =========================
router.get("/", optionalAuth, async (req, res) => {
  const q = listQuery.parse(req.query);
  const filter = {};

  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), "i");
    filter.$or = [{ title: rx }, { location: rx }, { description: rx }];
  }
  if (q.type && q.type !== "All Types") filter.propertyType = { $in: q.type.split(",").filter((t) => TYPES.includes(t)) };
  if (q.listingType) filter.listingType = q.listingType;
  if (q.location && q.location !== "All Locations") filter.location = new RegExp(`^${escapeRegex(q.location)}$`, "i");
  if (q.status) filter.status = q.status;
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    filter.price = {};
    if (q.minPrice !== undefined) filter.price.$gte = q.minPrice;
    if (q.maxPrice !== undefined) filter.price.$lte = q.maxPrice;
  }
  if (q.bedrooms !== undefined) filter.bedrooms = { $gte: q.bedrooms };
  if (q.bathrooms !== undefined) filter.bathrooms = { $gte: q.bathrooms };
  if (q.amenities) {
    const ids = q.amenities.split(",").filter((id) => mongoose.isValidObjectId(id));
    if (ids.length) filter.amenities = { $all: ids };
  }
  if (q.mine === "true") {
    // "mine" needs a logged-in agent/admin; resolved by the optional token check below.
    if (!req.user) throw new AppError(401, "Login required for mine=true");
    filter.createdBy = req.user.userId;
  }

  const limit = q.limit || (q.page ? 12 : 100);
  const page = q.page || 1;
  const [items, total] = await Promise.all([
    Property.find(filter).sort(SORTS[q.sort]).skip((page - 1) * limit).limit(limit).populate("amenities", "name icon").populate("createdBy", "name email phone"),
    Property.countDocuments(filter),
  ]);

  res.set({ "X-Total-Count": total, "X-Total-Pages": Math.max(1, Math.ceil(total / limit)), "X-Page": page, "X-Limit": limit });
  res.json(items);
});

// =========================
// Get by id (PUBLIC)
// =========================
router.get("/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(400, "Invalid property id");
  const property = await Property.findById(req.params.id).populate("amenities", "name icon").populate("createdBy", "name email phone");
  if (!property) throw new AppError(404, "Property not found");
  res.json(property);
});

// =========================
// Create (Agent/Admin) - images go to Cloudinary
// =========================
router.post(
  "/",
  protect,
  authorize("Admin", "Agent"),
  upload.fields([{ name: "image", maxCount: 1 }, { name: "images", maxCount: 6 }]),
  async (req, res) => {
    const clean = Object.fromEntries(Object.entries(req.body).map(([k, v]) => [k, typeof v === "string" ? xss(v, { whiteList: {}, stripIgnoreTag: true }) : v]));
    const data = createSchema.parse(clean);

    const main = req.files?.image?.[0];
    const extra = req.files?.images || [];
    const image = main ? await saveImage(main) : "";
    const images = await Promise.all(extra.map(saveImage));

    const property = await Property.create({ ...toDoc(data), image, images, createdBy: req.user.userId });
    res.status(201).json(property);
  }
);

async function loadOwned(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(400, "Invalid property id");
  const property = await Property.findById(req.params.id);
  if (!property) throw new AppError(404, "Property not found");
  if (req.user.role === "Agent" && String(property.createdBy) !== req.user.userId) {
    throw new AppError(403, "You can only modify your own properties.");
  }
  return property;
}

// =========================
// Update (owner Agent or Admin)
// =========================
router.patch("/:id", protect, authorize("Admin", "Agent"), validate(updateSchema), async (req, res) => {
  const property = await loadOwned(req);
  property.set(toDoc(req.body)); // body already whitelisted: createdBy / images can't be changed
  res.json(await property.save());
});

// =========================
// Delete (owner Agent or Admin)
// =========================
router.delete("/:id", protect, authorize("Admin", "Agent"), async (req, res) => {
  const property = await loadOwned(req);
  await property.deleteOne();
  res.json({ message: "Property deleted successfully" });
});

module.exports = router;
