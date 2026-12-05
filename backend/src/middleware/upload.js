const multer = require("multer");
const path = require("path");
const AppError = require("../utils/AppError");

const ALLOWED = /jpeg|jpg|png|webp/;

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { files: 7, fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const okExt = ALLOWED.test(path.extname(file.originalname).toLowerCase());
    const okMime = ALLOWED.test(file.mimetype);
    okExt && okMime ? cb(null, true) : cb(new AppError(400, "Only JPG, PNG or WEBP images are allowed (max 4MB)"));
  },
});
