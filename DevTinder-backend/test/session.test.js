const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { randomBytes } = require("node:crypto");
const { authenticateSession, SESSION_SECONDS, readSessionCookie } = require("../src/utils/session");
const { toPublicUser } = require("../src/utils/publicUser");

const secret = randomBytes(48).toString("hex");
const id = "507f1f77bcf86cd799439011";
const user = { _id: id, firstName: "Test" };
const dependencies = { jwt, secret, findUser: async () => user };

test("valid signed session resolves a user and an eight-hour deadline", async () => {
  const token = jwt.sign({ _id: id }, secret, { expiresIn: SESSION_SECONDS });
  const session = await authenticateSession(token, dependencies);
  assert.equal(session.user, user);
  assert.ok(session.expiresAt > Date.now());
  assert.ok(session.expiresAt <= Date.now() + SESSION_SECONDS * 1000);
});

test("missing, forged, expired, wrong-algorithm and malformed sessions are rejected", async () => {
  const invalid = [
    undefined,
    "not-a-token",
    jwt.sign({ _id: id }, "a-different-signing-key", { expiresIn: SESSION_SECONDS }),
    jwt.sign({ _id: id }, secret, { expiresIn: -1 }),
    jwt.sign({ _id: id }, secret, { algorithm: "HS384", expiresIn: SESSION_SECONDS }),
    jwt.sign({ _id: { $ne: null } }, secret, { expiresIn: SESSION_SECONDS }),
    jwt.sign({ _id: id }, secret),
  ];
  for (const token of invalid) await assert.rejects(authenticateSession(token, dependencies));
});

test("older seven-day tokens cannot bypass the new maximum session age", async () => {
  const token = jwt.sign({ _id: id, iat: Math.floor(Date.now() / 1000) - 9 * 3600 }, secret, { expiresIn: "7d" });
  await assert.rejects(authenticateSession(token, dependencies));
});

test("deleted accounts cannot use an otherwise valid token", async () => {
  const token = jwt.sign({ _id: id }, secret, { expiresIn: SESSION_SECONDS });
  await assert.rejects(authenticateSession(token, { ...dependencies, findUser: async () => null }));
});

test("cookie parsing ignores unrelated cookies and handles malformed encoding", () => {
  assert.equal(readSessionCookie("theme=dark; token=abc.def; other=x"), "abc.def");
  assert.equal(readSessionCookie("token=%invalid"), undefined);
  assert.equal(readSessionCookie("theme=dark"), undefined);
});

test("public user responses exclude credentials and unknown future private fields", () => {
  const response = toPublicUser({ ...user, emailId: "test@example.com", password: "hash", resetToken: "private", admin: true });
  assert.deepEqual(Object.keys(response).sort(), ["_id", "emailId", "firstName"]);
});
