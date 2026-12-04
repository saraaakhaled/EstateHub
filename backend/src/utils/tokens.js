const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const config = require("../config");
const RefreshToken = require("../models/RefreshToken");

const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");

function signAccessToken(user) {
  return jwt.sign({ userId: String(user._id), role: user.role }, config.jwtSecret, {
    expiresIn: config.accessTokenTtl,
  });
}

async function issueRefreshToken(user, family = crypto.randomUUID()) {
  const raw = crypto.randomBytes(48).toString("hex");
  await RefreshToken.create({
    user: user._id,
    tokenHash: hash(raw),
    family,
    expiresAt: new Date(Date.now() + config.refreshTokenDays * 86400000),
  });
  return raw;
}

// Rotation: every refresh token is single-use. Re-using an old token revokes the whole family.
async function rotateRefreshToken(raw) {
  const record = await RefreshToken.findOne({ tokenHash: hash(raw) });
  if (!record) return null;

  if (record.revokedAt) {
    await RefreshToken.updateMany({ family: record.family, revokedAt: null }, { revokedAt: new Date() });
    return null;
  }
  if (record.expiresAt < new Date()) return null;

  record.revokedAt = new Date();
  await record.save();
  return { userId: record.user, family: record.family };
}

async function revokeFamilyByToken(raw) {
  const record = await RefreshToken.findOne({ tokenHash: hash(raw) });
  if (record) {
    await RefreshToken.updateMany({ family: record.family, revokedAt: null }, { revokedAt: new Date() });
  }
}

module.exports = { signAccessToken, issueRefreshToken, rotateRefreshToken, revokeFamilyByToken };
