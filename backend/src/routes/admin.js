const express = require("express");
const mongoose = require("mongoose");
const { z } = require("zod");
const User = require("../models/User");
const Property = require("../models/Property");
const Inquiry = require("../models/Inquiry");
const ViewingAppointment = require("../models/ViewingAppointment");
const { protect, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");

const router = express.Router();
router.use(protect, authorize("Admin"));

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Aggregated metrics for the analytics dashboard
router.get("/stats", async (_req, res) => {
  const since = new Date();
  since.setMonth(since.getMonth() - 5);
  since.setDate(1);
  since.setHours(0, 0, 0, 0);

  const [users, properties, inquiries, appointments, byLocation, avgByType, byMonth, usersByRole, listingSplit] = await Promise.all([
    User.countDocuments(),
    Property.countDocuments(),
    Inquiry.countDocuments(),
    ViewingAppointment.countDocuments(),
    Property.aggregate([{ $group: { _id: "$location", count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 8 }]),
    Property.aggregate([{ $group: { _id: "$propertyType", avgPrice: { $avg: "$price" }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    ViewingAppointment.aggregate([
      { $match: { date: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$date" } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
    Property.aggregate([{ $group: { _id: "$listingType", count: { $sum: 1 } } }]),
  ]);

  res.json({
    totals: { users, properties, inquiries, appointments },
    propertiesByLocation: byLocation.map((r) => ({ label: r._id, value: r.count })),
    avgPriceByType: avgByType.map((r) => ({ label: r._id, value: Math.round(r.avgPrice), count: r.count })),
    appointmentsByMonth: byMonth.map((r) => ({ label: r._id, value: r.count })),
    usersByRole: usersByRole.map((r) => ({ label: r._id, value: r.count })),
    listingSplit: listingSplit.map((r) => ({ label: r._id, value: r.count })),
  });
});

const usersQuery = z.object({
  q: z.string().trim().max(80).optional(),
  role: z.enum(["Admin", "Agent", "Buyer"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

router.get("/users", async (req, res) => {
  const q = usersQuery.parse(req.query);
  const filter = {};
  if (q.role) filter.role = q.role;
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), "i");
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit),
    User.countDocuments(filter),
  ]);
  res.set({ "X-Total-Count": total, "X-Total-Pages": Math.max(1, Math.ceil(total / q.limit)), "X-Page": q.page }).json(items);
});

router.patch("/users/:id", validate(z.object({ role: z.enum(["Admin", "Agent", "Buyer"]).optional(), isActive: z.boolean().optional() })), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(400, "Invalid user id");
  if (req.params.id === req.user.userId) throw new AppError(400, "You cannot change your own role or status");
  const user = await User.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!user) throw new AppError(404, "User not found");
  res.json(user);
});

module.exports = router;
