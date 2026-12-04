require("dotenv").config({ quiet: true });

const isProd = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

function required(name) {
  const value = process.env[name];
  if (!value && !isTest) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

module.exports = {
  isProd,
  isTest,
  port: Number(process.env.PORT) || 3000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET || (isTest ? "test-secret" : required("JWT_SECRET")),
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || "15m",
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS) || 7,
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:4200")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.MAIL_FROM || "EstateHub <no-reply@estatehub.local>",
  },
  enableJobs: process.env.ENABLE_JOBS !== "false" && !isTest,
};
