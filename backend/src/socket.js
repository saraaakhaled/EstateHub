const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const config = require("./config");
const { setIO } = require("./utils/realtime");

// Real-time layer: each authenticated user joins a private room "user:<id>".
// Chat messages and notifications are pushed to that room by the REST routes.
function attachSocket(httpServer) {
  const io = new Server(httpServer, { cors: { origin: config.corsOrigins, credentials: true } });

  io.use((socket, next) => {
    try {
      const payload = jwt.verify(socket.handshake.auth?.token, config.jwtSecret);
      socket.userId = payload.userId;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.on("typing", ({ to }) => {
      if (typeof to === "string") io.to(`user:${to}`).emit("typing", { from: socket.userId });
    });
  });

  setIO(io);
  return io;
}

module.exports = { attachSocket };
