const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: "Property" },
    body: { type: String, required: true, trim: true, maxlength: 2000 },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

schema.index({ sender: 1, recipient: 1, createdAt: -1 });
schema.index({ recipient: 1, readAt: 1 });

module.exports = mongoose.model("Message", schema);
