process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret";

const mongoose = require("mongoose");
const request = require("supertest");
const bcrypt = require("bcryptjs");
const createApp = require("../src/app");
const User = require("../src/models/User");

let memoryServer;

// Uses TEST_MONGO_URI if provided (e.g. CI service), otherwise spins up mongodb-memory-server.
async function connect() {
  let uri = process.env.TEST_MONGO_URI;
  if (!uri) {
    const { MongoMemoryServer } = require("mongodb-memory-server");
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
  }
  await mongoose.connect(uri, { dbName: `estatehub_test_${process.pid}` });
}

async function disconnect() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}

async function clearDb() {
  const cols = mongoose.connection.collections;
  await Promise.all(Object.values(cols).map((c) => c.deleteMany({})));
}

const app = createApp();
const api = () => request(app);

async function makeUser(role = "Buyer", overrides = {}) {
  const n = Math.random().toString(36).slice(2, 8);
  const email = overrides.email || `${role.toLowerCase()}-${n}@test.com`;
  const password = await bcrypt.hash("Password123", 4);
  const user = await User.create({ name: `${role} ${n}`, email, password, role, phone: "0100000000", ...overrides });
  const res = await api().post("/api/v1/auth/login").send({ email, password: "Password123" });
  return { user, token: res.body.token, refreshToken: res.body.refreshToken, email };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

const propertyBody = (extra = {}) => ({
  title: "Sunny apartment in Maadi",
  description: "A lovely apartment close to everything you need.",
  price: 150000,
  propertyType: "Apartment",
  listingType: "Sale",
  location: "Maadi",
  bedrooms: 3,
  bathrooms: 2,
  area: 140,
  ...extra,
});

module.exports = { connect, disconnect, clearDb, api, makeUser, auth, propertyBody, mongoose };
