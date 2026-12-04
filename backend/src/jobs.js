const cron = require("node-cron");
const ViewingAppointment = require("./models/ViewingAppointment");
const User = require("./models/User");
const Property = require("./models/Property");
const Inquiry = require("./models/Inquiry");
const { sendMail } = require("./utils/mailer");
const { notify } = require("./utils/realtime");

// Background job #1: reminder e-mail ~24h before a confirmed viewing.
async function sendDueReminders(now = new Date()) {
  const horizon = new Date(now.getTime() + 24 * 3600 * 1000);
  const due = await ViewingAppointment.find({ status: "Confirmed", reminderSent: false, date: { $gt: now, $lte: horizon } })
    .populate("property", "title location")
    .populate("client", "name email")
    .populate("agent", "name email");

  for (const appt of due) {
    const when = appt.date.toUTCString();
    const title = appt.property?.title;
    await sendMail({ to: appt.client.email, subject: "Reminder: viewing tomorrow", text: `Hi ${appt.client.name}, reminder of your viewing of "${title}" on ${when}.` });
    await sendMail({ to: appt.agent.email, subject: "Reminder: viewing tomorrow", text: `Reminder: viewing of "${title}" with ${appt.client.name} on ${when}.` });
    await notify(appt.client._id, { type: "reminder", text: `Reminder: viewing of "${title}" within 24 hours`, link: "/customer/inquiries" });
    appt.reminderSent = true;
    await appt.save();
  }
  return due.length;
}

// Background job #2: weekly platform report for admins.
async function sendWeeklyReport(now = new Date()) {
  const since = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
  const [users, properties, inquiries, appointments, admins] = await Promise.all([
    User.countDocuments({ createdAt: { $gte: since } }),
    Property.countDocuments({ createdAt: { $gte: since } }),
    Inquiry.countDocuments({ createdAt: { $gte: since } }),
    ViewingAppointment.countDocuments({ createdAt: { $gte: since } }),
    User.find({ role: "Admin", isActive: true }),
  ]);
  const text = `EstateHub weekly report\n\nNew users: ${users}\nNew listings: ${properties}\nNew inquiries: ${inquiries}\nNew viewing requests: ${appointments}`;
  for (const a of admins) await sendMail({ to: a.email, subject: "EstateHub weekly report", text });
  return { users, properties, inquiries, appointments };
}

function startJobs() {
  cron.schedule("0 * * * *", () => sendDueReminders().catch((e) => console.error("reminder job", e)));
  cron.schedule("0 8 * * 1", () => sendWeeklyReport().catch((e) => console.error("weekly report job", e)));
  console.log("Background jobs scheduled (hourly reminders, weekly report)");
}

module.exports = { startJobs, sendDueReminders, sendWeeklyReport };
