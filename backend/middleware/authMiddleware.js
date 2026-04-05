const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET || "smartcourse-secret";

function signToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: "2d" }
  );
}

function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    res.status(401).json({ ok: false, message: "Authorization token required." });
    return;
  }

  const token = header.slice("Bearer ".length);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.auth = payload;
    next();
  } catch (_error) {
    res.status(401).json({ ok: false, message: "Invalid or expired token." });
  }
}

function requireRole(role) {
  return function (req, res, next) {
    if (!req.auth || req.auth.role !== role) {
      res.status(403).json({ ok: false, message: "Forbidden." });
      return;
    }
    next();
  };
}

module.exports = {
  signToken,
  authenticate,
  requireRole
};
