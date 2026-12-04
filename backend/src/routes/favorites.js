const express = require("express");
const mongoose = require("mongoose");
const Favorite = require("../models/Favorite");
const Property = require("../models/Property");
const { protect } = require("../middleware/auth");
const AppError = require("../utils/AppError");

const router = express.Router();
router.use(protect);

// Returns the favorited PROPERTIES (array) so the UI can render them directly.
router.get("/", async (req, res) => {
  const favs = await Favorite.find({ user: req.user.userId }).sort({ createdAt: -1 }).populate("property");
  res.json(favs.map((f) => f.property).filter(Boolean));
});

router.post("/:propertyId", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.propertyId)) throw new AppError(400, "Invalid property id");
  if (!(await Property.exists({ _id: req.params.propertyId }))) throw new AppError(404, "Property not found");
  await Favorite.updateOne({ user: req.user.userId, property: req.params.propertyId }, {}, { upsert: true });
  res.status(201).json({ message: "Added to favorites" });
});

router.delete("/:propertyId", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.propertyId)) throw new AppError(400, "Invalid property id");
  await Favorite.deleteOne({ user: req.user.userId, property: req.params.propertyId });
  res.json({ message: "Removed from favorites" });
});

module.exports = router;
