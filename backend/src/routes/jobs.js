const express = require("express");
const crypto = require("crypto");
const AppError = require("../utils/AppError");
const { sendDueReminders, sendWeeklyReport } = require("../jobs");
const { seedDatabase } = require("../seed");

const router = express.Router();

router.use((req, _res, next) => {
  const expected = Buffer.from(process.env.CRON_SECRET || "", "utf8");
  const authorization = req.headers.authorization || "";
  const match = authorization.match(/^Bearer (.+)$/);
  const actual = Buffer.from(match ? match[1] : "", "utf8");

  const ok =
    expected.length > 0 &&
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected);

  next(ok ? undefined : new AppError(401, "Unauthorized"));
});

router.get("/reminders", async (_req, res) => {
  res.json({ reminded: await sendDueReminders() });
});

router.post("/seed", async (_req, res) => {
  res.json(await seedDatabase({ reset: false }));
});

router.get("/weekly-report", async (_req, res) => {
  res.json(await sendWeeklyReport());
});

module.exports = router;
