const express = require("express");
const controller = require("../controllers/studentController");
const { authenticate } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

router.get("/state", authenticate, controller.getState);
router.put("/state", authenticate, controller.saveState);
router.get("/templates", authenticate, controller.getTemplates);
router.get("/transcript", authenticate, controller.getTranscript);
router.get("/transcript.csv", authenticate, controller.downloadTranscriptCsv);
router.get("/transcript.pdf", authenticate, controller.downloadTranscriptPdf);
router.post("/upload", authenticate, upload.single("file"), controller.uploadFile);

module.exports = router;
