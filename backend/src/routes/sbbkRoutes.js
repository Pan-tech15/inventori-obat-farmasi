const express = require("express");
const router = express.Router();
const controller = require("../controllers/sbbkController");
const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

// Admin & Operator bisa lihat daftar & detail
router.get("/", auth, role("Admin", "Operator"), controller.getAllSBBK);
router.get("/:id", auth, role("Admin", "Operator"), controller.getSBBKById);

// Hanya Operator yang bisa buat/update/delete draft
router.post("/", auth, role("Operator"), controller.createSBBK);
router.put("/:id", auth, role("Operator"), controller.updateSBBK);
router.delete("/:id", auth, role("Operator"), controller.deleteSBBK);

// Terbitkan SBBK
router.post("/:id/terbit", auth, role("Operator"), controller.terbitkanSBBK);
router.post(
  "/:id/cetak-ulang",
  auth,
  role("Operator"),
  controller.catatCetakUlang,
);

module.exports = router;
