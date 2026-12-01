const LOCAL_ORIGINS = [
  "http://localhost:5173", "http://localhost:5174", "http://127.0.0.1:5173",
];

const getAllowedOrigins = () => {
  const configured = (process.env.CLIENT_ORIGINS || "")
    .split(",").map((origin) => origin.trim()).filter(Boolean);
  return configured.length ? configured : process.env.NODE_ENV === "production" ? [] : LOCAL_ORIGINS;
};

// Non-browser clients still need a valid session; CORS is not authentication.
const isAllowedOrigin = (origin) => !origin || getAllowedOrigins().includes(origin);

module.exports = { getAllowedOrigins, isAllowedOrigin };
