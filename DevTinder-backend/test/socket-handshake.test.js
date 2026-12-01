const { test, before, after, mock } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { once } = require("node:events");
const { randomBytes } = require("node:crypto");
const jwt = require("jsonwebtoken");
const { io: connect } = require("socket.io-client");
const initializeSocket = require("../src/utils/socket");
const User = require("../src/models/user");
const ConnectionRequest = require("../src/models/connectionRequest");
const { Chat } = require("../src/models/chat");

const sender = "507f1f77bcf86cd799439011";
const target = "507f1f77bcf86cd799439012";
const stranger = "507f1f77bcf86cd799439013";
const user = { _id: sender, firstName: "Verified", lastName: "User" };
const chat = { messages: [], save: async () => {} };
let server, io, url, token;

before(async () => {
  process.env.NODE_ENV = "test";
  process.env.CLIENT_ORIGINS = "http://localhost:5173";
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  token = jwt.sign({ _id: sender }, process.env.JWT_SECRET, { expiresIn: "8h" });
  mock.method(User, "findById", async (id) => id === sender ? user : null);
  mock.method(ConnectionRequest, "exists", async (query) => query.$or.some((pair) => pair.fromUserId === sender && pair.toUserId === target));
  mock.method(Chat, "findOne", async () => chat);
  server = http.createServer();
  io = initializeSocket(server);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => io.close(resolve));
  mock.restoreAll();
});

const client = (cookie, origin = "http://localhost:5173") => connect(url, {
  transports: ["websocket"],
  reconnection: false,
  timeout: 1500,
  extraHeaders: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
});

test("socket handshake rejects missing and invalid sessions", async () => {
  for (const cookie of [undefined, "token=invalid"]) {
    const socket = client(cookie);
    try {
      const [error] = await once(socket, "connect_error");
      assert.match(error.message, /Authentication required/);
      assert.equal(socket.connected, false);
    } finally { socket.disconnect(); }
  }
});

test("WebSocket upgrades from an untrusted browser origin are rejected", async () => {
  const socket = client(`token=${token}`, "https://untrusted.example");
  try {
    await once(socket, "connect_error");
    assert.equal(socket.connected, false);
  } finally { socket.disconnect(); }
});

test("an authenticated socket cannot access a stranger's conversation", async () => {
  const socket = client(`token=${token}`);
  try {
    await once(socket, "connect");
    const response = await socket.timeout(1500).emitWithAck("joinChat", { targetUserId: stranger });
    assert.equal(response.ok, false);
    assert.equal(response.status, 403);
  } finally { socket.disconnect(); }
});

test("authorized socket messages use the verified identity over forged event fields", async () => {
  const socket = client(`token=${token}`);
  try {
    await once(socket, "connect");
    const joined = await socket.timeout(1500).emitWithAck("joinChat", { targetUserId: target });
    assert.equal(joined.ok, true);
    const message = once(socket, "messageReceived");
    const response = await socket.timeout(1500).emitWithAck("sendMessage", {
      targetUserId: target, userId: stranger, firstName: "Forged", text: "hello",
    });
    assert.equal(response.ok, true);
    const [event] = await message;
    assert.equal(event.senderId, sender);
    assert.equal(event.firstName, "Verified");
    assert.equal(chat.messages.at(-1).senderId, sender);
  } finally { socket.disconnect(); }
});
