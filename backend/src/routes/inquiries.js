const express = require("express");
const mongoose = require("mongoose");
const { z } = require("zod");
const Inquiry = require("../models/Inquiry");
const Property = require("../models/Property");
const { protect, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const { notify } = require("../utils/realtime");

const router = express.Router();
router.use(protect);

const createSchema = z.object({
  property: z.string().regex(/^[a-f\d]{24}$/i, "Invalid property id"),
  message: z.string().trim().min(3).max(2000),
});

router.post("/", validate(createSchema), async (req, res) => {
  const property = await Property.findById(req.body.property);
  if (!property) throw new AppError(404, "Property not found");

  const inquiry = await Inquiry.create({
    property: property._id,
    user: req.user.userId,
    agent: property.createdBy,
    message: req.body.message,
  });
  await notify(property.createdBy, { type: "inquiry", text: `New inquiry on "${property.title}"`, link: "/agent/inquiries" });
  res.status(201).json(inquiry);
});

router.get("/my", async (req, res) => {
  res.json(await Inquiry.find({ user: req.user.userId }).populate("property").sort({ createdAt: -1 }));
});

// Agent inbox (Admin sees everything)
router.get("/received", authorize("Agent", "Admin"), async (req, res) => {
  const filter = req.user.role === "Admin" ? {} : { agent: req.user.userId };
  res.json(await Inquiry.find(filter).populate("property", "title image location price").populate("user", "name email phone").sort({ createdAt: -1 }).limit(200));
});

router.patch("/:id/status", authorize("Agent", "Admin"), validate(z.object({ status: z.enum(["Pending", "Contacted", "Viewing Scheduled", "Closed"]) })), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(400, "Invalid inquiry id");
  const inquiry = await Inquiry.findById(req.params.id).populate("property", "title");
  if (!inquiry) throw new AppError(404, "Inquiry not found");
  if (req.user.role === "Agent" && String(inquiry.agent) !== req.user.userId) throw new AppError(403, "Not your inquiry");

  inquiry.status = req.body.status;
  await inquiry.save();
  await notify(inquiry.user, { type: "inquiry", text: `Your inquiry on "${inquiry.property?.title}" is now: ${inquiry.status}`, link: "/customer/inquiries" });
  res.json(inquiry);
});

module.exports = router;
