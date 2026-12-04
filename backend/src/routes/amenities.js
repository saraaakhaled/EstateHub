const express = require("express");
const { z } = require("zod");
const Amenity = require("../models/Amenity");
const { protect, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");

const router = express.Router();

router.get("/", async (_req, res) => res.json(await Amenity.find().sort({ name: 1 })));

router.post("/", protect, authorize("Admin"), validate(z.object({ name: z.string().trim().min(2).max(50), icon: z.string().max(10).optional() })), async (req, res) => {
  res.status(201).json(await Amenity.create(req.body));
});

module.exports = router;
