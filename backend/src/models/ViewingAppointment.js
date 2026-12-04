const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    property: { type: mongoose.Schema.Types.ObjectId, ref: "Property", required: true },
    client: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    agent: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: Date, required: true },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    status: { type: String, enum: ["Pending", "Confirmed", "Cancelled", "Completed"], default: "Pending" },
    reminderSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

schema.index({ agent: 1, date: 1 });
schema.index({ client: 1, date: 1 });
schema.index({ status: 1, date: 1, reminderSent: 1 });

module.exports = mongoose.model("ViewingAppointment", schema);
