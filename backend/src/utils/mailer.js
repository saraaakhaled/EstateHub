const nodemailer = require("nodemailer");
const config = require("../config");

let transporter;
function getTransporter() {
  if (transporter) return transporter;
  transporter = config.smtp.host
    ? nodemailer.createTransport({
        host: config.smtp.host,
        port: config.smtp.port,
        secure: config.smtp.port === 465,
        auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
      })
    : nodemailer.createTransport({ jsonTransport: true }); // dev/test: logs instead of sending
  return transporter;
}

async function sendMail({ to, subject, text }) {
  try {
    const info = await getTransporter().sendMail({ from: config.smtp.from, to, subject, text });
    if (!config.smtp.host && !config.isTest) console.log("[mail:dev]", subject, "->", to);
    return info;
  } catch (err) {
    console.error("Mail error:", err.message);
    return null;
  }
}

module.exports = { sendMail };
