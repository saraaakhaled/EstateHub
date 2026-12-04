const { connect, disconnect, clearDb, api, makeUser, auth } = require("./helpers");

beforeAll(connect);
afterAll(disconnect);
beforeEach(clearDb);

const signup = (body = {}) =>
  api().post("/api/v1/auth/signup").send({ name: "Test User", email: "t@test.com", password: "Password123", phone: "0100000000", ...body });

describe("Health", () => {
  test("GET /api/health reports db status", async () => {
    const res = await api().get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", db: "connected" });
  });
});

describe("Auth & security", () => {
  test("signup creates a Buyer and returns tokens (no password leaked)", async () => {
    const res = await signup();
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("Buyer");
    expect(res.body.token).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  test("signup can NOT self-assign the Admin role", async () => {
    const res = await signup({ role: "Admin" });
    expect(res.status).toBe(400);
  });

  test("signup allows Agent role", async () => {
    const res = await signup({ role: "Agent" });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe("Agent");
  });

  test("duplicate email returns 409", async () => {
    await signup();
    expect((await signup()).status).toBe(409);
  });

  test("weak password is rejected with field errors", async () => {
    const res = await signup({ password: "short" });
    expect(res.status).toBe(400);
    expect(res.body.errors.some((e) => e.field === "password")).toBe(true);
  });

  test("login succeeds with correct credentials and fails with wrong ones", async () => {
    const { email } = await makeUser("Buyer");
    expect((await api().post("/api/v1/auth/login").send({ email, password: "Password123" })).status).toBe(200);
    expect((await api().post("/api/v1/auth/login").send({ email, password: "WrongPass1" })).status).toBe(401);
  });

  test("NoSQL injection in login is rejected", async () => {
    await makeUser("Buyer");
    const res = await api().post("/api/v1/auth/login").send({ email: { $ne: null }, password: { $ne: null } });
    expect(res.status).toBe(400);
  });

  test("protected route requires a token, accepts a valid one", async () => {
    expect((await api().get("/api/v1/auth/profile")).status).toBe(401);
    const { token } = await makeUser("Buyer");
    const res = await api().get("/api/v1/auth/profile").set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.password).toBeUndefined();
  });

  test("refresh token rotates and the old token is rejected", async () => {
    const { refreshToken } = await makeUser("Buyer");
    const first = await api().post("/api/v1/auth/refresh").send({ refreshToken });
    expect(first.status).toBe(200);
    expect(first.body.refreshToken).not.toBe(refreshToken);
    const reuse = await api().post("/api/v1/auth/refresh").send({ refreshToken });
    expect(reuse.status).toBe(401);
  });

  test("re-using an old refresh token revokes the whole token family", async () => {
    const { refreshToken } = await makeUser("Buyer");
    const first = await api().post("/api/v1/auth/refresh").send({ refreshToken });
    await api().post("/api/v1/auth/refresh").send({ refreshToken }); // reuse -> attack detected
    const latest = await api().post("/api/v1/auth/refresh").send({ refreshToken: first.body.refreshToken });
    expect(latest.status).toBe(401);
  });

  test("a disabled account can no longer use its token", async () => {
    const { user, token } = await makeUser("Buyer");
    user.isActive = false;
    await user.save();
    expect((await api().get("/api/v1/auth/profile").set(auth(token))).status).toBe(401);
  });
});
