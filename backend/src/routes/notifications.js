const express = require("express");
const Notification = require("../models/Notification");
const { protect } = require("../middleware/auth");

const router = express.Router();
router.use(protect);

router.get("/", async (req, res) => {
  const [items, unread] = await Promise.all([
    Notification.find({ user: req.user.userId }).sort({ createdAt: -1 }).limit(50),
    Notification.countDocuments({ user: req.user.userId, readAt: null }),
  ]);
  res.set("X-Unread-Count", unread).json(items);
});

router.patch("/read-all", async (req, res) => {
  await Notification.updateMany({ user: req.user.userId, readAt: null }, { readAt: new Date() });
  res.json({ message: "All notifications marked as read" });
});

module.exports = router;
