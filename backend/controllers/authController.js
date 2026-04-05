const bcrypt = require("bcryptjs");
const userModel = require("../models/userModel");
const { signToken } = require("../middleware/authMiddleware");

async function register(req, res) {
  try {
    const fullName = String(req.body.fullName || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const role = req.body.role === "admin" ? "admin" : "student";

    if (!fullName || !email || password.length < 6) {
      res.status(400).json({ ok: false, message: "Invalid registration input." });
      return;
    }

    const existing = await userModel.findByEmail(email);
    if (existing) {
      res.status(409).json({ ok: false, message: "An account with this email already exists." });
      return;
    }

    const user = await userModel.createUser({
      fullName,
      email,
      passwordHash: await bcrypt.hash(password, 10),
      role
    });

    res.status(201).json({
      ok: true,
      user: userModel.formatUser(user),
      token: signToken(user)
    });
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not register user." });
  }
}

async function login(req, res) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!email || !password) {
      res.status(400).json({ ok: false, message: "Email and password are required." });
      return;
    }

    const user = await userModel.findByEmail(email);
    if (!user) {
      res.status(401).json({ ok: false, message: "Invalid email or password." });
      return;
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      res.status(401).json({ ok: false, message: "Invalid email or password." });
      return;
    }

    res.json({
      ok: true,
      user: userModel.formatUser(user),
      token: signToken(user)
    });
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not sign in." });
  }
}

async function me(req, res) {
  try {
    const user = await userModel.findById(req.auth.userId);
    if (!user) {
      res.status(404).json({ ok: false, message: "User not found." });
      return;
    }

    res.json({ ok: true, user: userModel.formatUser(user) });
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not fetch current user." });
  }
}

async function updateAccount(req, res) {
  try {
    const user = await userModel.findById(req.auth.userId);
    if (!user) {
      res.status(404).json({ ok: false, message: "User not found." });
      return;
    }

    const fullName = String(req.body.fullName || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const newPassword = String(req.body.newPassword || "");

    if (!fullName || !email) {
      res.status(400).json({ ok: false, message: "Name and email are required." });
      return;
    }

    const emailTaken = await userModel.emailInUse(email, req.auth.userId);
    if (emailTaken) {
      res.status(409).json({ ok: false, message: "Email is already used by another account." });
      return;
    }

    let updated = await userModel.updateProfile(req.auth.userId, {
      fullName,
      email
    });

    if (newPassword) {
      if (newPassword.length < 6) {
        res.status(400).json({ ok: false, message: "New password must be at least 6 characters." });
        return;
      }
      updated = await userModel.updatePassword(req.auth.userId, await bcrypt.hash(newPassword, 10));
    }

    res.json({ ok: true, user: userModel.formatUser(updated) });
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not update account." });
  }
}

module.exports = {
  register,
  login,
  me,
  updateAccount
};
