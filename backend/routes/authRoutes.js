const express = require("express");
const controller = require("../controllers/authController");
const { authenticate } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register", controller.register);
router.post("/login", controller.login);
router.get("/me", authenticate, controller.me);
router.put("/account", authenticate, controller.updateAccount);

module.exports = router;
