const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, required: true },
    text: { type: String, required: true },
    link: { type: String, default: "" },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

schema.index({ user: 1, readAt: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", schema);
