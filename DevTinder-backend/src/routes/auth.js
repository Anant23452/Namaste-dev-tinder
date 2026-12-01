const express = require("express");
const authRouter = express.Router();

const { validateSignUpData } = require("../utils/validation");
const User = require("../models/user");
const bcrypt = require("bcrypt");
const { setSessionCookie, clearSessionCookie } = require("../utils/session");
const { toPublicUser } = require("../utils/publicUser");

authRouter.post("/signup", async (req, res) => {
  try {
    // Validation of data
    validateSignUpData(req);  

    const {
      firstName,
      lastName,
      emailId,
      password,
      age,
      gender,
      photoUrl,
      about,
      skills,
    } = req.body;

    // Hash the password before storage; never log credentials or hashes.
    const passwordHash = await bcrypt.hash(password, 10);

    // Creating a new instance of the User model
    const user = new User({
      firstName,
      lastName,
      emailId,
      password: passwordHash,
      age,
      gender,
      photoUrl,
      about,
      skills,
    });

    const savedUser = await user.save();
    const token = await savedUser.getJWT();

    setSessionCookie(res, token);
    res.status(201).json({ message: "User Added successfully!", data: toPublicUser(savedUser) });
  } catch (err) {
    res.status(400).send("ERROR : " + err.message);
  }
});

authRouter.post("/login", async (req, res) => {
  try {
    const { emailId, password } = req.body;
    if (typeof emailId !== "string" || typeof password !== "string" ||
        password.length > 1024) {
      return res.status(401).send("Invalid credentials");
    }
    const user = await User.findOne({ emailId: emailId.trim().toLowerCase() }).select("+password");
    if (!user) {
      return res.status(401).send("Invalid credentials");
    }

    const isPasswordValid = await user.validatePassword(password);

    if (isPasswordValid) {
      const token = await user.getJWT();

      setSessionCookie(res, token);
      res.json(toPublicUser(user));
    } else {
      return res.status(401).send("Invalid credentials");
    }
  } catch (err) {
    res.status(500).send("Unable to log in. Please try again.");
  }
});

authRouter.post("/logout", async (req, res) => {
  clearSessionCookie(res);
  res.send("Logout Successful!!");
});

module.exports = authRouter;
