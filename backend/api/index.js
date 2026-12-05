// Vercel serverless entry point: every request is rewritten to this function (see vercel.json).
const mongoose = require("mongoose");
const config = require("../src/config");
const createApp = require("../src/app");

const app = createApp();
let connecting = null; // connection is cached across warm invocations

async function ensureDb() {
  if (mongoose.connection.readyState === 1) return;
  if (!config.mongoUri) throw new Error("MONGO_URI is not set");
  connecting = connecting || mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5 });
  try {
    await connecting;
  } catch (err) {
    connecting = null;
    throw err;
  }
}

module.exports = async (req, res) => {
  try {
    await ensureDb();
  } catch (err) {
    console.error("DB connection failed:", err.message);
    return res.status(503).json({ status: "degraded", db: "disconnected", message: "Database unavailable" });
  }
  return app(req, res);
};
