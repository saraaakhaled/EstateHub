// "Demo mode": runs the API with a built-in temporary MongoDB. No Atlas, no .env needed.
// Data is re-created (seeded) every time you start it.
process.env.JWT_SECRET = process.env.JWT_SECRET || "demo-secret-change-me";
process.env.CORS_ORIGINS = process.env.CORS_ORIGINS || "http://localhost:4200";
process.env.ENABLE_JOBS = "false";

const mongoose = require("mongoose");
const http = require("http");
const { MongoMemoryServer } = require("mongodb-memory-server");

(async () => {
  console.log("Starting built-in database (first run downloads MongoDB, please wait 1-3 minutes)...");
  const mongod = await MongoMemoryServer.create();
  process.env.MONGO_URI = mongod.getUri("estatehub");
  await mongoose.connect(process.env.MONGO_URI);

  const { seedDatabase } = require("./seed");
  await seedDatabase({ reset: true });

  const config = require("./config");
  const createApp = require("./app");
  const { attachSocket } = require("./socket");
  const server = http.createServer(createApp());
  attachSocket(server);
  server.listen(config.port, () => {
    console.log("\n==============================================");
    console.log(" API is ready:  http://localhost:" + config.port + "/api/health");
    console.log(" Now open:      http://localhost:4200");
    console.log("==============================================\n");
  });

  process.on("SIGINT", async () => { await mongod.stop(); process.exit(0); });
})().catch((e) => { console.error("Demo failed to start:", e.message); process.exit(1); });
