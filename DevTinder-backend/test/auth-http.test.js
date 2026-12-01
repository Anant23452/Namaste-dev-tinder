const { test, before, after, mock } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomBytes } = require("node:crypto");
const express = require("express");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const User = require("../src/models/user");
const authRouter = require("../src/routes/auth");
const profileRouter = require("../src/routes/profile");
const premiumRouter = require("../src/routes/premium");
const { SESSION_SECONDS } = require("../src/utils/session");

process.env.JWT_SECRET = randomBytes(48).toString("hex");
process.env.NODE_ENV = "production";
let server, origin, savedUser;

before(async () => {
  mock.method(User.prototype, "save", async function () {
    await this.validate();
    savedUser = this;
    return this;
  });
  mock.method(User, "findOne", (query) => ({
    select: async () => savedUser?.emailId === query.emailId ? savedUser : null,
  }));
  mock.method(User, "findById", async (id) => savedUser?._id.toString() === String(id) ? savedUser : null);
  const app = express();
  app.use(express.json(), cookieParser(), authRouter, profileRouter, premiumRouter);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  mock.restoreAll();
  if (server) await new Promise((resolve) => server.close(resolve));
});

const request = (path, { body, cookie, method = "POST" } = {}) => fetch(origin + path, {
  method,
  headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
  ...(body ? { body: JSON.stringify(body) } : {}),
  signal: AbortSignal.timeout(5000),
});

test("signup hashes the password and returns only safe profile data and a protected cookie", async () => {
  const password = "Test-password-123!";
  const response = await request("/signup", { body: { firstName: "Tester", lastName: "Example", emailId: "test@example.com", password } });
  assert.equal(response.status, 201);
  const body = await response.json();
  assert.equal(body.data.password, undefined);
  assert.equal(body.data.emailId, "test@example.com");
  assert.notEqual(savedUser.password, password);
  assert.equal(await bcrypt.compare(password, savedUser.password), true);
  assert.equal(JSON.stringify(savedUser).includes(savedUser.password), false);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Max-Age=28800/);
  assert.match(cookie, /Path=\//);
  const token = cookie.match(/^token=([^;]+)/)[1];
  const claims = jwt.verify(token, process.env.JWT_SECRET);
  assert.equal(claims.exp - claims.iat, SESSION_SECONDS);
});

test("wrong credentials and untyped login payloads return 401", async () => {
  for (const body of [
    { emailId: "test@example.com", password: "wrong" },
    { emailId: "missing@example.com", password: "wrong" },
    { emailId: { $ne: null }, password: "wrong" },
    { emailId: "test@example.com", password: "a".repeat(1025) },
  ]) {
    const response = await request("/login", { body });
    assert.equal(response.status, 401);
    assert.equal(await response.text(), "Invalid credentials");
    assert.equal(response.headers.get("set-cookie"), null);
  }
});

test("login and authenticated profile responses do not expose the selected hash", async () => {
  const login = await request("/login", { body: { emailId: " TEST@EXAMPLE.COM ", password: "Test-password-123!" } });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).password, undefined);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const profile = await request("/profile/view", { method: "GET", cookie });
  assert.equal(profile.status, 200);
  assert.equal((await profile.json()).password, undefined);
  const edit = await request("/profile/edit", { method: "PATCH", cookie, body: { about: "Updated profile" } });
  assert.equal(edit.status, 200);
  const body = await edit.json();
  assert.equal(body.data.password, undefined);
  assert.equal(body.data.about, "Updated profile");
});

test("missing, invalid and expired HTTP sessions consistently return 401", async () => {
  const expired = jwt.sign({ _id: savedUser._id.toString() }, process.env.JWT_SECRET, { expiresIn: -1 });
  for (const cookie of [undefined, "token=invalid", `token=${expired}`]) {
    const response = await request("/profile/view", { method: "GET", cookie });
    assert.equal(response.status, 401);
    assert.equal(await response.text(), "Please log in again.");
  }
});

test("logout clears the cookie with matching protective attributes", async () => {
  const response = await request("/logout");
  assert.equal(response.status, 200);
  const cookie = response.headers.get("set-cookie");
  assert.match(cookie, /^token=;/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=Lax/);
  assert.ok(new Date(cookie.match(/Expires=([^;]+)/)[1]).getTime() < Date.now());
});

test("optional payment configuration does not block auth and order creation fails safely", async () => {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  const token = await savedUser.getJWT();
  const unavailable = await request("/payment/create", { cookie: `token=${token}`, body: { membershipType: "silver" } });
  assert.equal(unavailable.status, 503);
});


test("existing passwords over 72 bytes still log in while new signups reject them", async () => {
  const previousUser = savedUser;
  const password = "Legacy-password-123!".repeat(6);
  assert.ok(Buffer.byteLength(password, "utf8") > 72);
  const account = {
    firstName: "Legacy", lastName: "Account", emailId: "legacy@example.com",
  };
  savedUser = new User({ ...account, password: await bcrypt.hash(password, 10) });
  try {
    const login = await request("/login", { body: { emailId: account.emailId, password } });
    assert.equal(login.status, 200);
    assert.equal((await login.json()).password, undefined);
    assert.ok(login.headers.get("set-cookie"));
    const signup = await request("/signup", { body: { ...account, password } });
    assert.equal(signup.status, 400);
    assert.equal(signup.headers.get("set-cookie"), null);
  } finally {
    savedUser = previousUser;
  }
});
