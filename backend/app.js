const path = require("path");
const express = require("express");
const cors = require("cors");

const { initializeDatabase } = require("./db/db");
const authRoutes = require("./routes/authRoutes");
const studentRoutes = require("./routes/studentRoutes");
const adminRoutes = require("./routes/adminRoutes");

const app = express();
const PORT = Number(process.env.PORT || 3000);

const frontendDir = path.join(__dirname, "..", "frontend");
const assetsDir = path.join(__dirname, "..", "assets");
const uploadsDir = path.join(__dirname, "uploads");

app.use(cors());
app.use(express.json());

app.get("/api/health", function (_req, res) {
  res.json({ ok: true });
});

app.use("/api/auth", authRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/admin", adminRoutes);

app.use("/assets", express.static(assetsDir));
app.use("/uploads", express.static(uploadsDir));
app.use(express.static(frontendDir));

app.get("/", function (_req, res) {
  res.redirect(302, "/html/index.html");
});

app.use(function (_req, res) {
  res.status(404).json({ ok: false, message: "Not found." });
});

app.use(function (error, _req, res, _next) {
  if (error && error.name === "MulterError") {
    if (error.code === "LIMIT_FILE_SIZE") {
      res.status(400).json({ ok: false, message: "Uploaded file is too large. Max size is 5MB." });
      return;
    }
    res.status(400).json({ ok: false, message: error.message || "Invalid file upload request." });
    return;
  }

  if (error && error.message === "Unsupported file type. Allowed: JPG, PNG, PDF.") {
    res.status(400).json({ ok: false, message: error.message });
    return;
  }

  console.error(error);
  res.status(500).json({ ok: false, message: "Unexpected server error." });
});

initializeDatabase()
  .then(function () {
    app.listen(PORT, function () {
      console.log("SmartCourse backend running on port " + PORT);
      console.log("Open frontend at http://localhost:" + PORT + "/html/index.html");
    });
  })
  .catch(function (error) {
    console.error("Failed to initialize database", error);
    process.exit(1);
  });
