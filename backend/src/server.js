const http = require("http");
const mongoose = require("mongoose");
const config = require("./config");
const createApp = require("./app");
const { attachSocket } = require("./socket");
const { startJobs } = require("./jobs");

async function main() {
  if (!config.mongoUri) throw new Error("MONGO_URI is not set");
  await mongoose.connect(config.mongoUri);
  console.log("MongoDB connected");

  const server = http.createServer(createApp());
  attachSocket(server);
  server.listen(config.port, () => console.log(`API listening on :${config.port}`));
  if (config.enableJobs) startJobs();

  const shutdown = () => server.close(() => mongoose.connection.close().then(() => process.exit(0)));
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err) => {
  console.error("Fatal startup error:", err.message);
  process.exit(1);
});
