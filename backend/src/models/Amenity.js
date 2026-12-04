const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    icon: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Amenity", schema);
