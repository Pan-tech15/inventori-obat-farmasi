const express = require("express");
const router = express.Router();
const controller = require("../controllers/permintaanController");
const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

// Semua role bisa lihat daftar (difilter di controller)
router.get("/", auth, controller.getAllPermintaan);

// Semua role bisa lihat detail (difilter di controller)
router.get("/:id", auth, controller.getPermintaanById);

// Khusus Kab/Kota membuat permintaan
router.post("/", auth, role("Kab/Kota"), controller.createPermintaan);

module.exports = router;
