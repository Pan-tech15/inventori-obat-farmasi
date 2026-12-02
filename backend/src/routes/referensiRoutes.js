const express = require("express");
const router = express.Router();
const referensiController = require("../controllers/referensiController");
const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

// Semua role yang login bisa melihat referensi
router.get("/", auth, referensiController.getAllReferensi);
router.get("/:tipe", auth, referensiController.getReferensiByTipe);

// Hanya Admin yang bisa menambah & mengubah referensi
router.post("/", auth, role("Admin"), referensiController.createReferensi);
router.put("/:id", auth, role("Admin"), referensiController.updateReferensi);

module.exports = router;
