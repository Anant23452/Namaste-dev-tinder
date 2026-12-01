const { Server } = require("socket.io");
const { Chat } = require("../models/chat");
const ConnectionRequest = require("../models/connectionRequest");
const { authenticateSession, readSessionCookie } = require("./session");
const { isAllowedOrigin } = require("../config/origins");
const { registerChatHandlers } = require("./chatHandlers");

const initializeSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: (origin, callback) => callback(null, isAllowedOrigin(origin)),
      credentials: true,
    },
    // CORS alone does not protect WebSocket upgrades.
    allowRequest: (request, callback) => callback(null, isAllowedOrigin(request.headers.origin)),
    maxHttpBufferSize: 16 * 1024,
  });

  io.use(async (socket, next) => {
    try {
      const token = readSessionCookie(socket.handshake.headers.cookie);
      const session = await authenticateSession(token);
      socket.data.sessionToken = token;
      socket.data.expiresAt = session.expiresAt;
      next();
    } catch {
      next(new Error("Authentication required"));
    }
  });

  io.on("connection", (socket) => {
    const expiresIn = Math.max(0, socket.data.expiresAt - Date.now());
    const expiryTimer = setTimeout(() => socket.disconnect(true), expiresIn);
    expiryTimer.unref?.();
    socket.on("disconnect", () => clearTimeout(expiryTimer));
    registerChatHandlers(io, socket, {
      authenticate: authenticateSession,
      ConnectionRequest,
      Chat,
    });
  });
  return io;
};

module.exports = initializeSocket;
