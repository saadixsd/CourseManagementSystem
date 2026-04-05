const fs = require("fs");
const path = require("path");
const multer = require("multer");

const uploadsDir = path.join(__dirname, "..", "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

function sanitizeBaseName(fileName) {
  const ext = path.extname(String(fileName || ""));
  const baseName = path.basename(String(fileName || ""), ext);
  return baseName.replace(/[^a-z0-9_-]/gi, "_").slice(0, 80) || "upload";
}

function fileFilter(_req, file, cb) {
  const allowedMimeTypes = new Set([
    "image/jpeg",
    "image/png",
    "application/pdf"
  ]);

  if (!allowedMimeTypes.has(file.mimetype)) {
    cb(new Error("Unsupported file type. Allowed: JPG, PNG, PDF."));
    return;
  }

  cb(null, true);
}

const storage = multer.diskStorage({
  destination: function (_req, _file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (_req, file, cb) {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeBaseName = sanitizeBaseName(file.originalname);
    cb(null, Date.now() + "-" + safeBaseName + ext);
  }
});

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024
  }
});

module.exports = upload;
