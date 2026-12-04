const jwt = require("jsonwebtoken");
const config = require("../config");
const User = require("../models/User");
const AppError = require("../utils/AppError");

async function resolveUser(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const decoded = jwt.verify(header.split(" ")[1], config.jwtSecret);
  // Re-read role/status from DB so bans and role changes apply immediately.
  const user = await User.findById(decoded.userId).select("role isActive");
  if (!user || !user.isActive) throw new AppError(401, "Account not found or disabled");
  return { userId: String(user._id), role: user.role };
}

const protect = async (req, _res, next) => {
  try {
    const user = await resolveUser(req);
    if (!user) throw new AppError(401, "Access denied. No token provided.");
    req.user = user;
    next();
  } catch (err) {
    next(err.status ? err : new AppError(401, "Invalid or expired token"));
  }
};

// Attaches req.user when a valid token is present but never blocks (public routes).
const optionalAuth = async (req, _res, next) => {
  try {
    req.user = (await resolveUser(req)) || undefined;
  } catch (_) {
    req.user = undefined;
  }
  next();
};

const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new AppError(401, "Unauthorized"));
  if (!roles.includes(req.user.role)) {
    return next(new AppError(403, "Access denied. You do not have permission."));
  }
  next();
};

module.exports = { protect, optionalAuth, authorize };
