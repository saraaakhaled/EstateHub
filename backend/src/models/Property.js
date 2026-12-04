const mongoose = require("mongoose");

const propertySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    price: { type: Number, required: true, min: 0 },
    propertyType: {
      type: String,
      enum: ["Apartment", "Villa", "House", "Office", "Land", "Chalet"],
      required: true,
    },
    listingType: { type: String, enum: ["Sale", "Rent"], required: true },
    status: { type: String, enum: ["Available", "Sold", "Rented"], default: "Available" },
    location: { type: String, required: true, trim: true },
    coordinates: {
      lat: { type: Number, min: -90, max: 90 },
      lng: { type: Number, min: -180, max: 180 },
    },
    bedrooms: { type: Number, required: true, min: 0 },
    bathrooms: { type: Number, required: true, min: 0 },
    area: { type: Number, required: true, min: 0 },
    image: { type: String, default: "" }, // Cloudinary URL (or local filename in dev)
    images: { type: [String], default: [] },
    amenities: [{ type: mongoose.Schema.Types.ObjectId, ref: "Amenity" }], // many-to-many
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

propertySchema.index({ propertyType: 1, listingType: 1, price: 1 });
propertySchema.index({ location: 1 });
propertySchema.index({ createdBy: 1, createdAt: -1 });
propertySchema.index({ status: 1 });
propertySchema.index({ title: "text", description: "text", location: "text" });

module.exports = mongoose.model("Property", propertySchema);
