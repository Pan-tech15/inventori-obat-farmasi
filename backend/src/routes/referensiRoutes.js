const express = require("express");
const router = express.Router();
const referensiController = require("../controllers/referensiController");
const auth = require("../middlewares/authMiddleware");

// Semua role yang login bisa melihat referensi
router.get("/:tipe", auth, referensiController.getReferensiByTipe);

module.exports = router;
