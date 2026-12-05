const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const mongoose = require("mongoose");
const config = require("./config");
const sanitize = require("./middleware/sanitize");
const { notFound, errorHandler } = require("./middleware/error");
const { uploadDir } = require("./utils/storage");

function createApp() {
  const app = express();
  app.set("trust proxy", 1); // Render / Vercel sit behind a proxy

  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
        cb(new Error("Not allowed by CORS"));
      },
      exposedHeaders: ["X-Total-Count", "X-Total-Pages", "X-Page", "X-Limit", "X-Unread-Count"],
    })
  );
  if (!config.isTest) app.use(morgan(config.isProd ? "combined" : "dev"));

  if (!config.isTest) {
    app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false }));
    app.use("/api/v1/auth/login", rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, message: { message: "Too many login attempts, try again later." } }));
    app.use("/api/v1/auth/signup", rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, message: { message: "Too many signups from this IP." } }));
  }

  app.use(express.json({ limit: "100kb" }));
  app.use(sanitize);
  if (!config.isProd) app.use("/uploads", express.static(uploadDir)); // dev-only; prod uses Cloudinary

  app.get("/api/health", (_req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({ status: dbUp ? "ok" : "degraded", db: dbUp ? "connected" : "disconnected", uptime: Math.round(process.uptime()), timestamp: new Date().toISOString() });
  });

  const v1 = express.Router();
  v1.use("/auth", require("./routes/auth"));
  v1.use("/properties", require("./routes/properties"));
  v1.use("/inquiries", require("./routes/inquiries"));
  v1.use("/favorites", require("./routes/favorites"));
  v1.use("/appointments", require("./routes/appointments"));
  v1.use("/messages", require("./routes/messages"));
  v1.use("/notifications", require("./routes/notifications"));
  v1.use("/amenities", require("./routes/amenities"));
  v1.use("/admin", require("./routes/admin"));
  v1.use("/jobs", require("./routes/jobs"));
  app.use("/api/v1", v1);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
