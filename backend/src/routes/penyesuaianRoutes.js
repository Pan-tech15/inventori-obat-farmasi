const express = require("express");
const router = express.Router();
const controller = require("../controllers/penyesuaianController");
const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

router.get("/", auth, role("Admin", "Operator"), controller.getAllPenyesuaian);
router.post("/", auth, role("Operator"), controller.createPenyesuaian);

module.exports = router;
