const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: "Property", required: true },
  },
  { timestamps: true }
);

schema.index({ user: 1, property: 1 }, { unique: true }); // many-to-many join

module.exports = mongoose.model("Favorite", schema);
