const mongoose = require("mongoose");

const inquirySchema = new mongoose.Schema(
  {
    property: { type: mongoose.Schema.Types.ObjectId, ref: "Property", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    agent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: ["Pending", "Contacted", "Viewing Scheduled", "Closed"],
      default: "Pending",
    },
  },
  { timestamps: true }
);

inquirySchema.index({ user: 1, createdAt: -1 });
inquirySchema.index({ agent: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model("Inquiry", inquirySchema);
