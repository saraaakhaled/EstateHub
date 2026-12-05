const { connect, disconnect, clearDb, api, makeUser, auth, propertyBody } = require("./helpers");
const Property = require("../src/models/Property");
const ViewingAppointment = require("../src/models/ViewingAppointment");
const Notification = require("../src/models/Notification");
const { sendDueReminders } = require("../src/jobs");

beforeAll(connect);
afterAll(disconnect);
beforeEach(clearDb);

async function setup() {
  const agent = await makeUser("Agent");
  const buyer = await makeUser("Buyer");
  const property = await Property.create({ ...propertyBody(), createdBy: agent.user._id });
  return { agent, buyer, property };
}

describe("Favorites", () => {
  test("add, list (as properties) and remove", async () => {
    const { buyer, property } = await setup();
    expect((await api().post(`/api/v1/favorites/${property._id}`).set(auth(buyer.token))).status).toBe(201);
    await api().post(`/api/v1/favorites/${property._id}`).set(auth(buyer.token)); // idempotent
    const list = await api().get("/api/v1/favorites").set(auth(buyer.token));
    expect(list.body).toHaveLength(1);
    expect(list.body[0].title).toBe(property.title);
    await api().delete(`/api/v1/favorites/${property._id}`).set(auth(buyer.token));
    expect((await api().get("/api/v1/favorites").set(auth(buyer.token))).body).toHaveLength(0);
  });
});

describe("Inquiries", () => {
  test("buyer sends inquiry, agent sees it, agent updates status, buyer cannot", async () => {
    const { agent, buyer, property } = await setup();
    const created = await api().post("/api/v1/inquiries").set(auth(buyer.token)).send({ property: String(property._id), message: "Is it available?" });
    expect(created.status).toBe(201);

    const inbox = await api().get("/api/v1/inquiries/received").set(auth(agent.token));
    expect(inbox.body).toHaveLength(1);
    expect(await Notification.countDocuments({ user: agent.user._id })).toBe(1);

    expect((await api().patch(`/api/v1/inquiries/${created.body._id}/status`).set(auth(buyer.token)).send({ status: "Closed" })).status).toBe(403);
    const upd = await api().patch(`/api/v1/inquiries/${created.body._id}/status`).set(auth(agent.token)).send({ status: "Contacted" });
    expect(upd.status).toBe(200);
    expect(upd.body.status).toBe("Contacted");
  });

  test("XSS payload in an inquiry message is sanitized", async () => {
    const { buyer, property } = await setup();
    const res = await api().post("/api/v1/inquiries").set(auth(buyer.token)).send({ property: String(property._id), message: 'Hello <script>alert(1)</script><img src=x onerror=alert(1)>' });
    expect(res.status).toBe(201);
    expect(res.body.message).not.toMatch(/<script|<img|onerror/i);
  });

  test("another agent cannot read an inquiry inbox that is not theirs", async () => {
    const { buyer, property } = await setup();
    const stranger = await makeUser("Agent");
    await api().post("/api/v1/inquiries").set(auth(buyer.token)).send({ property: String(property._id), message: "Hello there" });
    expect((await api().get("/api/v1/inquiries/received").set(auth(stranger.token))).body).toHaveLength(0);
  });
});

describe("Viewing appointments + reminder job", () => {
  const inHours = (h) => new Date(Date.now() + h * 3600 * 1000).toISOString();

  test("rejects a viewing date in the past", async () => {
    const { buyer, property } = await setup();
    const res = await api().post("/api/v1/appointments").set(auth(buyer.token)).send({ property: String(property._id), date: "2020-01-01T10:00:00Z" });
    expect(res.status).toBe(400);
  });

  test("buyer books, agent confirms, reminder job fires once within 24h", async () => {
    const { agent, buyer, property } = await setup();
    const booked = await api().post("/api/v1/appointments").set(auth(buyer.token)).send({ property: String(property._id), date: inHours(20) });
    expect(booked.status).toBe(201);

    const confirmed = await api().patch(`/api/v1/appointments/${booked.body._id}/status`).set(auth(agent.token)).send({ status: "Confirmed" });
    expect(confirmed.status).toBe(200);

    expect(await sendDueReminders()).toBe(1);
    expect(await sendDueReminders()).toBe(0); // reminderSent flag prevents duplicates
    expect((await ViewingAppointment.findById(booked.body._id)).reminderSent).toBe(true);
  });

  test("buyer cannot confirm, but can cancel their own appointment", async () => {
    const { buyer, property } = await setup();
    const booked = await api().post("/api/v1/appointments").set(auth(buyer.token)).send({ property: String(property._id), date: inHours(48) });
    expect((await api().patch(`/api/v1/appointments/${booked.body._id}/status`).set(auth(buyer.token)).send({ status: "Confirmed" })).status).toBe(403);
    expect((await api().patch(`/api/v1/appointments/${booked.body._id}/status`).set(auth(buyer.token)).send({ status: "Cancelled" })).status).toBe(200);
  });
});

describe("Messages", () => {
  test("send, list conversations with unread count, mark as read", async () => {
    const { agent, buyer } = await setup();
    const sent = await api().post("/api/v1/messages").set(auth(buyer.token)).send({ recipient: String(agent.user._id), body: "Hi agent" });
    expect(sent.status).toBe(201);

    const convs = await api().get("/api/v1/messages/conversations").set(auth(agent.token));
    expect(convs.body[0].unread).toBe(1);

    const thread = await api().get(`/api/v1/messages/with/${buyer.user._id}`).set(auth(agent.token));
    expect(thread.body).toHaveLength(1);
    expect((await api().get("/api/v1/messages/conversations").set(auth(agent.token))).body[0].unread).toBe(0);
  });
});

describe("Admin", () => {
  test("stats are admin-only and return aggregated data", async () => {
    const { agent, buyer, property } = await setup();
    const admin = await makeUser("Admin");
    expect((await api().get("/api/v1/admin/stats").set(auth(buyer.token))).status).toBe(403);
    expect((await api().get("/api/v1/admin/stats").set(auth(agent.token))).status).toBe(403);
    const res = await api().get("/api/v1/admin/stats").set(auth(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.totals.properties).toBe(1);
    expect(res.body.propertiesByLocation[0]).toMatchObject({ label: property.location, value: 1 });
  });

  test("admin can promote a user and disable an account; cannot change self", async () => {
    const admin = await makeUser("Admin");
    const buyer = await makeUser("Buyer");
    const promoted = await api().patch(`/api/v1/admin/users/${buyer.user._id}`).set(auth(admin.token)).send({ role: "Agent" });
    expect(promoted.body.role).toBe("Agent");
    expect((await api().patch(`/api/v1/admin/users/${admin.user._id}`).set(auth(admin.token)).send({ role: "Buyer" })).status).toBe(400);
    const list = await api().get("/api/v1/admin/users?limit=1&page=1").set(auth(admin.token));
    expect(list.headers["x-total-count"]).toBe("2");
  });
});

describe("Cron job endpoints (Vercel Cron)", () => {
  test("reject requests without the correct CRON_SECRET", async () => {
    process.env.CRON_SECRET = "cron-secret-value";
    expect((await api().get("/api/v1/jobs/reminders")).status).toBe(401);
    expect((await api().get("/api/v1/jobs/reminders").set("Authorization", "Bearer wrong-secret-valu")).status).toBe(401);
  });

  test("run when the secret matches", async () => {
    process.env.CRON_SECRET = "cron-secret-value";
    const ok = await api().get("/api/v1/jobs/reminders").set("Authorization", "Bearer cron-secret-value");
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ reminded: 0 });
    const report = await api().get("/api/v1/jobs/weekly-report").set("Authorization", "Bearer cron-secret-value");
    expect(report.status).toBe(200);
  });

  test("are closed when CRON_SECRET is not configured", async () => {
    delete process.env.CRON_SECRET;
    expect((await api().get("/api/v1/jobs/reminders")).status).toBe(401);
  });
});

describe("One-time seed endpoint", () => {
  test("requires the Bearer secret, rejects query secrets, and is idempotent", async () => {
    process.env.CRON_SECRET = "cron-secret-value";

    expect((await api().post("/api/v1/jobs/seed")).status).toBe(401);
    expect((await api().get("/api/v1/jobs/seed?key=cron-secret-value")).status).toBe(401);

    const first = await api()
      .post("/api/v1/jobs/seed")
      .set("Authorization", "Bearer cron-secret-value");
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ seeded: true });

    const second = await api()
      .post("/api/v1/jobs/seed")
      .set("Authorization", "Bearer cron-secret-value");
    expect(second.status).toBe(200);
    expect(second.body).toEqual({ seeded: false });
  });
});
