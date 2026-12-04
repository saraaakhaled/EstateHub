const express = require("express");
const mongoose = require("mongoose");
const { z } = require("zod");
const Message = require("../models/Message");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const { emitToUser, notify } = require("../utils/realtime");

const router = express.Router();
router.use(protect);

const sendSchema = z.object({
  recipient: z.string().regex(/^[a-f\d]{24}$/i),
  property: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  body: z.string().trim().min(1).max(2000),
});

// Latest message per conversation partner + unread counts
router.get("/conversations", async (req, res) => {
  const me = new mongoose.Types.ObjectId(req.user.userId);
  const rows = await Message.aggregate([
    { $match: { $or: [{ sender: me }, { recipient: me }] } },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: { $cond: [{ $eq: ["$sender", me] }, "$recipient", "$sender"] },
        last: { $first: "$$ROOT" },
        unread: { $sum: { $cond: [{ $and: [{ $eq: ["$recipient", me] }, { $eq: ["$readAt", null] }] }, 1, 0] } },
      },
    },
    { $sort: { "last.createdAt": -1 } },
  ]);
  const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }).select("name role");
  const byId = Object.fromEntries(users.map((u) => [String(u._id), u]));
  res.json(rows.map((r) => ({ user: byId[String(r._id)], lastMessage: r.last.body, lastAt: r.last.createdAt, unread: r.unread })));
});

router.get("/with/:userId", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.userId)) throw new AppError(400, "Invalid user id");
  const me = req.user.userId;
  const other = req.params.userId;
  const messages = await Message.find({ $or: [{ sender: me, recipient: other }, { sender: other, recipient: me }] }).sort({ createdAt: 1 }).limit(300);
  await Message.updateMany({ sender: other, recipient: me, readAt: null }, { readAt: new Date() });
  res.json(messages);
});

router.post("/", validate(sendSchema), async (req, res) => {
  if (req.body.recipient === req.user.userId) throw new AppError(400, "You cannot message yourself");
  const recipient = await User.findById(req.body.recipient);
  if (!recipient || !recipient.isActive) throw new AppError(404, "Recipient not found");

  const msg = await Message.create({ sender: req.user.userId, ...req.body });
  emitToUser(req.body.recipient, "message:new", msg);
  await notify(req.body.recipient, { type: "message", text: "You have a new message", link: `/messages?with=${req.user.userId}` });
  res.status(201).json(msg);
});

module.exports = router;
