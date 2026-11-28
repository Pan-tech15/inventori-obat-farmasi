const express = require("express");
const router = express.Router();
const obatController = require("../controllers/obatController");
const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

// Semua role bisa melihat obat (untuk dropdown)
router.get(
  "/",
  auth,
  role("Admin", "Operator", "Kab/Kota"),
  obatController.getAllObat,
);

// Hanya Admin yang bisa menambah obat
router.post("/", auth, role("Admin"), obatController.createObat);

module.exports = router;
