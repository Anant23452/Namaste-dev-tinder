const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const express = require("express");
const connectDB = require("./config/database");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const http = require("http");
const initializeSocket = require("./utils/socket");
const { getAllowedOrigins, isAllowedOrigin } = require("./config/origins");
require("./utils/cronjob")

const app = express();

// Configure CORS
if (!process.env.JWT_SECRET || !process.env.DB_CONNECTION_SECRET) {
  throw new Error("Set JWT_SECRET and DB_CONNECTION_SECRET in the server environment.");
}
if (process.env.NODE_ENV === "production" &&
    (process.env.JWT_SECRET.length < 32 ||
     process.env.JWT_SECRET === "replace_with_a_random_secret_at_least_32_characters" ||
     getAllowedOrigins().length === 0)) {
  throw new Error("Production requires a long random JWT_SECRET and explicit CLIENT_ORIGINS.");
}

app.use(
  cors({
    origin: function (origin, callback) {
      // allow requests with no origin (like mobile apps, curl, postman)
      if (isAllowedOrigin(origin)) {
        callback(null, true);
      } else {
        callback(Object.assign(new Error("Origin is not allowed."), { status: 403 }));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Middleware
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());

// Import Routes
const authRouter = require("./routes/auth");
const profileRouter = require("./routes/profile");
const requestRouter = require("./routes/request");
const userRouter = require("./routes/user");
const chatRouter = require("./routes/chat");
const payementRoute = require("./routes/premium");

// Mount Routes
app.use("/", authRouter);
app.use("/", profileRouter);
app.use("/", requestRouter);
app.use("/", userRouter);
app.use("/", chatRouter);
app.use("/",payementRoute)

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = [400, 403, 413].includes(err.status) ? err.status : 500;
  res.status(status).json({ message: status === 500 ? "An unexpected server error occurred." : err.message });
});

// Create HTTP Server & Integrate Socket.io
const server = http.createServer(app);
initializeSocket(server);

// Database Connection & Server Startup
const PORT = process.env.PORT || 7777;

connectDB()
  .then(() => {
    console.log("Database connection established...");
    server.listen(PORT, () => {
      console.log(`Server is successfully listening on port ${PORT}...`);
    });
  })
  .catch((err) => {
    console.error("Database cannot be connected!!");
  });
