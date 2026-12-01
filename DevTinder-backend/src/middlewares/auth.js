const { authenticateSession } = require("../utils/session");

const createUserAuth = (authenticate = authenticateSession) => async (req, res, next) => {
  try {
    const session = await authenticate(req.cookies?.token);
    req.user = session.user;
    req.authSession = session;
    next();
  } catch {
    return res.status(401).send("Please log in again.");
  }
};

module.exports = {
  userAuth: createUserAuth(),
  createUserAuth,
};
