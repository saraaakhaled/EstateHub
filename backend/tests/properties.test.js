const { connect, disconnect, clearDb, api, makeUser, auth, propertyBody, mongoose } = require("./helpers");
const Property = require("../src/models/Property");

beforeAll(connect);
afterAll(disconnect);
beforeEach(clearDb);

describe("Properties - RBAC", () => {
  test("public users can list and view properties without a token", async () => {
    const { user } = await makeUser("Agent");
    const p = await Property.create({ ...propertyBody(), createdBy: user._id });
    expect((await api().get("/api/v1/properties")).status).toBe(200);
    expect((await api().get(`/api/v1/properties/${p._id}`)).status).toBe(200);
  });

  test("Buyer cannot create a property (403) and anonymous gets 401", async () => {
    const { token } = await makeUser("Buyer");
    expect((await api().post("/api/v1/properties").set(auth(token)).send(propertyBody())).status).toBe(403);
    expect((await api().post("/api/v1/properties").send(propertyBody())).status).toBe(401);
  });

  test("Agent creates a property and becomes its owner", async () => {
    const { user, token } = await makeUser("Agent");
    const res = await api().post("/api/v1/properties").set(auth(token)).field(Object.fromEntries(Object.entries(propertyBody()).map(([k, v]) => [k, String(v)])));
    expect(res.status).toBe(201);
    expect(res.body.createdBy).toBe(String(user._id));
  });

  test("mass assignment is blocked (createdBy in body is ignored)", async () => {
    const { user: agent, token } = await makeUser("Agent");
    const { user: victim } = await makeUser("Agent");
    const res = await api().post("/api/v1/properties").set(auth(token)).field({ ...Object.fromEntries(Object.entries(propertyBody()).map(([k, v]) => [k, String(v)])), createdBy: String(victim._id) });
    expect(res.body.createdBy).toBe(String(agent._id));
  });

  test("Agent cannot edit or delete another agent's property", async () => {
    const { user: owner } = await makeUser("Agent");
    const { token: other } = await makeUser("Agent");
    const p = await Property.create({ ...propertyBody(), createdBy: owner._id });
    expect((await api().patch(`/api/v1/properties/${p._id}`).set(auth(other)).send({ price: 1 })).status).toBe(403);
    expect((await api().delete(`/api/v1/properties/${p._id}`).set(auth(other))).status).toBe(403);
  });

  test("PATCH cannot change the owner", async () => {
    const { user, token } = await makeUser("Agent");
    const { user: other } = await makeUser("Agent");
    const p = await Property.create({ ...propertyBody(), createdBy: user._id });
    const res = await api().patch(`/api/v1/properties/${p._id}`).set(auth(token)).send({ price: 99, createdBy: String(other._id) });
    expect(res.status).toBe(200);
    expect(res.body.price).toBe(99);
    expect(res.body.createdBy).toBe(String(user._id));
  });

  test("Admin can delete any property", async () => {
    const { user: agent } = await makeUser("Agent");
    const { token } = await makeUser("Admin");
    const p = await Property.create({ ...propertyBody(), createdBy: agent._id });
    expect((await api().delete(`/api/v1/properties/${p._id}`).set(auth(token))).status).toBe(200);
  });

  test("invalid id returns 400 and unknown id returns 404", async () => {
    expect((await api().get("/api/v1/properties/not-an-id")).status).toBe(400);
    expect((await api().get(`/api/v1/properties/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
  });
});

describe("Properties - filtering & pagination", () => {
  beforeEach(async () => {
    const { user } = await makeUser("Agent");
    await Property.insertMany(
      Array.from({ length: 25 }, (_, i) => ({
        ...propertyBody({ title: `Listing number ${i}`, price: (i + 1) * 10000, propertyType: i % 2 ? "Villa" : "Apartment", location: i % 5 === 0 ? "Zamalek" : "Maadi" }),
        createdBy: user._id,
      }))
    );
  });

  test("paginates server-side and exposes totals in headers", async () => {
    const res = await api().get("/api/v1/properties?page=2&limit=10");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(10);
    expect(res.headers["x-total-count"]).toBe("25");
    expect(res.headers["x-total-pages"]).toBe("3");
  });

  test("filters by type, price range and location together", async () => {
    const res = await api().get("/api/v1/properties?type=Villa&minPrice=50000&maxPrice=150000&location=Maadi");
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    res.body.forEach((p) => {
      expect(p.propertyType).toBe("Villa");
      expect(p.price).toBeGreaterThanOrEqual(50000);
      expect(p.price).toBeLessThanOrEqual(150000);
    });
  });

  test("sorts by price descending", async () => {
    const res = await api().get("/api/v1/properties?sort=price_desc&limit=3");
    expect(res.body.map((p) => p.price)).toEqual([250000, 240000, 230000]);
  });

  test("regex characters in search are escaped (no ReDoS / injection)", async () => {
    const res = await api().get("/api/v1/properties?q=.*(");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(0);
  });
});
