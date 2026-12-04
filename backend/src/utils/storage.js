const fs = require("fs");
const path = require("path");
const { v2: cloudinary } = require("cloudinary");
const config = require("../config");

const hasCloudinary = Boolean(config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret);
if (hasCloudinary) {
  cloudinary.config({
    cloud_name: config.cloudinary.cloudName,
    api_key: config.cloudinary.apiKey,
    api_secret: config.cloudinary.apiSecret,
    secure: true,
  });
}

const uploadDir = path.join(__dirname, "..", "..", "uploads");

// Returns a full https URL (Cloudinary) or a local filename (dev fallback only).
async function saveImage(file) {
  if (hasCloudinary) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: "estatehub/properties", resource_type: "image" },
        (err, result) => (err ? reject(err) : resolve(result.secure_url))
      );
      stream.end(file.buffer);
    });
  }
  if (config.isProd) {
    throw new Error("Cloudinary is not configured; image upload is disabled in production.");
  }
  fs.mkdirSync(uploadDir, { recursive: true });
  const ext = path.extname(file.originalname).toLowerCase();
  const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
  fs.writeFileSync(path.join(uploadDir, name), file.buffer);
  return name;
}

module.exports = { saveImage, uploadDir, hasCloudinary };
