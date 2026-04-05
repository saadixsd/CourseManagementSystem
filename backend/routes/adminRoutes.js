const express = require("express");
const controller = require("../controllers/adminController");
const { authenticate, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/state", authenticate, requireRole("admin"), controller.getState);
router.put("/state", authenticate, requireRole("admin"), controller.saveState);
router.get("/stats", authenticate, requireRole("admin"), controller.getStats);

module.exports = router;
