const Notification = require("../models/Notification");

let io = null;
const setIO = (instance) => { io = instance; };

function emitToUser(userId, event, payload) {
  if (io) io.to(`user:${userId}`).emit(event, payload);
}

// Persist a notification and push it in real time.
async function notify(userId, { type, text, link }) {
  const n = await Notification.create({ user: userId, type, text, link });
  emitToUser(userId, "notification:new", n);
  return n;
}

module.exports = { setIO, emitToUser, notify };
