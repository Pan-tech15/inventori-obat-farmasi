const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");
const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

// Pendaftaran akun mandiri oleh calon pengguna (status awal: Nonaktif)
router.post("/register", userController.registerUser);

// Admin, Operator, dan Pimpinan dapat membaca daftar user (tanpa password) untuk statistik dashboard & monitoring
router.get(
  "/",
  auth,
  role("Admin", "Operator", "Pimpinan"),
  userController.getAllUsers,
);

// Hanya Admin yang dapat menambah, mengubah, dan mengaktifkan/menonaktifkan akun
router.post("/", auth, role("Admin"), userController.createUser);
router.put("/:id", auth, role("Admin"), userController.updateUser);
router.patch(
  "/:id/status",
  auth,
  role("Admin"),
  userController.toggleUserStatus,
);

module.exports = router;