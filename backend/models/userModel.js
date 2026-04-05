const { run, get, generateId } = require("../db/db");

function splitName(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/);
  return {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" ")
  };
}

function formatUser(row) {
  if (!row) {
    return null;
  }
  const names = splitName(row.full_name);
  return {
    id: row.id,
    fullName: row.full_name,
    firstName: names.firstName,
    lastName: names.lastName,
    email: row.email,
    role: row.role
  };
}

async function findByEmail(email) {
  return get("SELECT * FROM users WHERE email = ?", [String(email || "").toLowerCase()]);
}

async function findById(userId) {
  return get("SELECT * FROM users WHERE id = ?", [userId]);
}

async function emailInUse(email, excludeUserId) {
  const normalized = String(email || "").toLowerCase();
  const row = await get("SELECT id FROM users WHERE email = ? AND id != ?", [normalized, excludeUserId || ""]);
  return !!row;
}

async function createUser(input) {
  const now = Date.now();
  const id = generateId("user");
  await run(
    "INSERT INTO users (id, full_name, email, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      id,
      input.fullName,
      String(input.email || "").toLowerCase(),
      input.passwordHash,
      input.role,
      now,
      now
    ]
  );
  return findById(id);
}

async function updateProfile(userId, payload) {
  await run("UPDATE users SET full_name = ?, email = ?, updated_at = ? WHERE id = ?", [
    payload.fullName,
    String(payload.email || "").toLowerCase(),
    Date.now(),
    userId
  ]);
  return findById(userId);
}

async function updatePassword(userId, passwordHash) {
  await run("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", [passwordHash, Date.now(), userId]);
  return findById(userId);
}

module.exports = {
  formatUser,
  findByEmail,
  findById,
  emailInUse,
  createUser,
  updateProfile,
  updatePassword
};
