const express = require("express");
const bcrypt = require("bcryptjs");
const { z } = require("zod");
const User = require("../models/User");
const { protect } = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const { signAccessToken, issueRefreshToken, rotateRefreshToken, revokeFamilyByToken } = require("../utils/tokens");

const router = express.Router();

const signupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Za-z]/, "Password must contain a letter")
    .regex(/\d/, "Password must contain a number"),
  phone: z.string().trim().min(6).max(20),
  // Admin can never be self-assigned. Only Buyer / Agent are allowed here.
  role: z.enum(["Buyer", "Agent"]).default("Buyer"),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, phone: u.phone });

async function authResponse(user, status, message, res) {
  const token = signAccessToken(user);
  const refreshToken = await issueRefreshToken(user);
  res.status(status).json({ message, token, refreshToken, user: publicUser(user) });
}

router.post("/signup", validate(signupSchema), async (req, res) => {
  if (await User.exists({ email: req.body.email })) throw new AppError(409, "Email already registered");
  const password = await bcrypt.hash(req.body.password, 12);
  const user = await User.create({ ...req.body, password });
  await authResponse(user, 201, "User registered successfully", res);
});

router.post("/login", validate(loginSchema), async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select("+password");
  const ok = user && user.isActive && (await bcrypt.compare(req.body.password, user.password));
  if (!ok) throw new AppError(401, "Invalid email or password");
  await authResponse(user, 200, "Login successful", res);
});

router.post("/refresh", validate(z.object({ refreshToken: z.string().min(20) })), async (req, res) => {
  const rotated = await rotateRefreshToken(req.body.refreshToken);
  if (!rotated) throw new AppError(401, "Invalid or expired refresh token");
  const user = await User.findById(rotated.userId);
  if (!user || !user.isActive) throw new AppError(401, "Account not found or disabled");
  res.json({
    token: signAccessToken(user),
    refreshToken: await issueRefreshToken(user, rotated.family),
    user: publicUser(user),
  });
});

router.post("/logout", validate(z.object({ refreshToken: z.string().optional() })), async (req, res) => {
  if (req.body.refreshToken) await revokeFamilyByToken(req.body.refreshToken);
  res.json({ message: "Logged out" });
});

router.get("/profile", protect, async (req, res) => {
  const user = await User.findById(req.user.userId);
  if (!user) throw new AppError(404, "User not found");
  res.json(user);
});

router.get("/agents", async (_req, res) => {
  res.json(await User.find({ role: "Agent", isActive: true }));
});

module.exports = router;
