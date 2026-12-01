const express = require("express");
const chatRouter = express.Router();
const { Chat } = require("../models/chat");
const { userAuth } = require("../middlewares/auth");
const ConnectionRequest = require("../models/connectionRequest");
const { authorizeChat } = require("../utils/chatAccess");

chatRouter.get("/chat/:targetUserId", userAuth, async (req, res) => {
  try {
    const { targetUserId } = req.params;
    const userId = req.user._id;
    await authorizeChat(userId, targetUserId, ConnectionRequest);

    let chat = await Chat.findOne({
      participants: { $all: [userId, targetUserId], $size: 2 },
    }).populate({
      path: "messages.senderId",
      select: "firstName lastName",
    });

    if (!chat) {
      return res.json({ messages: [] });
    }

    res.json(chat);
  } catch (err) {
    const status = [400, 403].includes(err.status) ? err.status : 500;
    res.status(status).send(status === 500 ? "Unable to load this conversation." : err.message);
  }
});

module.exports = chatRouter;
