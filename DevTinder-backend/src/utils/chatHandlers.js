const { authorizeChat, getRoomId, validateMessage } = require("./chatAccess");

// Dependencies are passed in so authorization behavior can be tested without a database.
const registerChatHandlers = (io, socket, { authenticate, ConnectionRequest, Chat }) => {
  const run = (operation) => async (payload = {}, acknowledge) => {
    try {
      let session;
      try {
        // Recheck expiry and account existence for every event, not only the handshake.
        session = await authenticate(socket.data.sessionToken);
      } catch {
        const response = { ok: false, error: "Please log in again.", status: 401 };
        if (typeof acknowledge === "function") acknowledge(response);
        socket.emit("chatError", response);
        socket.disconnect(true);
        return;
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw Object.assign(new Error("Invalid chat request."), { status: 400 });
      }
      const user = session.user;
      const targetUserId = payload.targetUserId;
      await authorizeChat(user._id, targetUserId, ConnectionRequest);
      await operation({ user, targetUserId, payload });
      if (typeof acknowledge === "function") acknowledge({ ok: true });
    } catch (error) {
      const status = [400, 403].includes(error.status) ? error.status : 500;
      const response = {
        ok: false,
        status,
        error: status === 500 ? "Unable to process this message. Please try again." : error.message,
      };
      if (typeof acknowledge === "function") acknowledge(response);
      socket.emit("chatError", response);
    }
  };

  socket.on("joinChat", run(async ({ user, targetUserId }) => {
    await socket.join(getRoomId(user._id, targetUserId));
  }));

  socket.on("sendMessage", run(async ({ user, targetUserId, payload }) => {
    const text = validateMessage(payload.text);
    let chat = await Chat.findOne({
      participants: { $all: [user._id, targetUserId], $size: 2 },
    });
    if (!chat) chat = new Chat({ participants: [user._id, targetUserId], messages: [] });
    // The sender and display name come from the verified account, never from the event.
    chat.messages.push({ senderId: user._id, text });
    await chat.save();
    io.to(getRoomId(user._id, targetUserId)).emit("messageReceived", {
      senderId: String(user._id),
      firstName: user.firstName,
      lastName: user.lastName,
      text,
    });
  }));
};

module.exports = { registerChatHandlers };
