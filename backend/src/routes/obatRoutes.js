const express = require("express");
const router = express.Router();
const obatController = require("../controllers/obatController");
const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

// Semua role bisa melihat obat (untuk dropdown)
router.get(
  "/",
  auth,
  role("Admin", "Operator", "Kab/Kota", "Pimpinan"),
  obatController.getAllObat,
);

// Hanya Admin yang bisa menambah & mengubah obat
router.post("/", auth, role("Admin"), obatController.createObat);
router.put("/:id", auth, role("Admin"), obatController.updateObat);

module.exports = router;
