const express = require("express");
const mongoose = require("mongoose");
const { z } = require("zod");
const ViewingAppointment = require("../models/ViewingAppointment");
const Property = require("../models/Property");
const User = require("../models/User");
const { protect, authorize } = require("../middleware/auth");
const validate = require("../middleware/validate");
const AppError = require("../utils/AppError");
const { notify } = require("../utils/realtime");
const { sendMail } = require("../utils/mailer");

const router = express.Router();
router.use(protect);

const createSchema = z.object({
  property: z.string().regex(/^[a-f\d]{24}$/i),
  date: z.coerce.date().refine((d) => d.getTime() > Date.now(), "Viewing date must be in the future"),
  note: z.string().trim().max(500).optional(),
});

router.post("/", validate(createSchema), async (req, res) => {
  const property = await Property.findById(req.body.property);
  if (!property) throw new AppError(404, "Property not found");
  if (String(property.createdBy) === req.user.userId) throw new AppError(400, "You cannot book a viewing on your own property");

  const appt = await ViewingAppointment.create({
    property: property._id,
    client: req.user.userId,
    agent: property.createdBy,
    date: req.body.date,
    note: req.body.note,
  });

  const [client, agent] = await Promise.all([User.findById(req.user.userId), User.findById(property.createdBy)]);
  await notify(property.createdBy, { type: "appointment", text: `${client.name} requested a viewing of "${property.title}"`, link: "/agent/inquiries" });
  await sendMail({ to: client.email, subject: "Viewing request received", text: `Hi ${client.name}, your viewing request for "${property.title}" on ${appt.date.toUTCString()} was sent to ${agent.name}.` });
  res.status(201).json(appt);
});

router.get("/my", async (req, res) => {
  res.json(await ViewingAppointment.find({ client: req.user.userId }).populate("property", "title image location").populate("agent", "name phone").sort({ date: 1 }));
});

router.get("/received", authorize("Agent", "Admin"), async (req, res) => {
  const filter = req.user.role === "Admin" ? {} : { agent: req.user.userId };
  res.json(await ViewingAppointment.find(filter).populate("property", "title image location").populate("client", "name email phone").sort({ date: 1 }).limit(200));
});

router.patch("/:id/status", validate(z.object({ status: z.enum(["Confirmed", "Cancelled", "Completed"]) })), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(400, "Invalid appointment id");
  const appt = await ViewingAppointment.findById(req.params.id).populate("property", "title").populate("client", "name email");
  if (!appt) throw new AppError(404, "Appointment not found");

  const isAgent = ["Agent", "Admin"].includes(req.user.role) && (req.user.role === "Admin" || String(appt.agent) === req.user.userId);
  const isClient = String(appt.client._id) === req.user.userId;
  if (!isAgent && !(isClient && req.body.status === "Cancelled")) throw new AppError(403, "You cannot change this appointment");

  appt.status = req.body.status;
  await appt.save();

  const target = isClient ? appt.agent : appt.client._id;
  await notify(target, { type: "appointment", text: `Viewing of "${appt.property?.title}" is now ${appt.status}`, link: isClient ? "/agent/inquiries" : "/customer/inquiries" });
  if (appt.status === "Confirmed") {
    await sendMail({ to: appt.client.email, subject: "Your viewing is confirmed", text: `Your viewing of "${appt.property?.title}" on ${appt.date.toUTCString()} is confirmed.` });
  }
  res.json(appt);
});

module.exports = router;
