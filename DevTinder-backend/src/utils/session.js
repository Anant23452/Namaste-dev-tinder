const SESSION_SECONDS = 8 * 60 * 60;
const SESSION_MAX_AGE_MS = SESSION_SECONDS * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
});

const setSessionCookie = (res, token) => {
  res.cookie("token", token, {
    ...cookieOptions(),
    maxAge: SESSION_MAX_AGE_MS,
  });
};

const clearSessionCookie = (res) => {
  res.clearCookie("token", cookieOptions());
};

const readSessionCookie = (header = "") => {
  const value = header.split(";").find((part) => part.trim().startsWith("token="));
  if (!value) return undefined;
  try {
    return decodeURIComponent(value.trim().slice("token=".length));
  } catch {
    return undefined;
  }
};

const authenticateSession = async (token, dependencies = {}) => {
  if (typeof token !== "string" || !token) {
    throw new Error("Authentication required");
  }
  const jwt = dependencies.jwt || require("jsonwebtoken");
  const findUser = dependencies.findUser || ((id) => require("../models/user").findById(id));
  const secret = dependencies.secret || process.env.JWT_SECRET;
  const claims = jwt.verify(token, secret, {
    algorithms: ["HS256"],
    maxAge: SESSION_SECONDS,
  });
  if (
    !claims ||
    typeof claims._id !== "string" ||
    !/^[a-f\d]{24}$/i.test(claims._id) ||
    !Number.isFinite(claims.iat) ||
    !Number.isFinite(claims.exp)
  ) {
    throw new Error("Invalid session");
  }
  const user = await findUser(claims._id);
  if (!user) throw new Error("Authentication required");
  return {
    user,
    expiresAt: Math.min(claims.exp, claims.iat + SESSION_SECONDS) * 1000,
  };
};

module.exports = {
  SESSION_SECONDS,
  SESSION_MAX_AGE_MS,
  cookieOptions,
  setSessionCookie,
  clearSessionCookie,
  readSessionCookie,
  authenticateSession,
};
