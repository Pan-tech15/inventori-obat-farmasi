const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
const { User, AuditTrail } = require("../models");

const SALT_ROUNDS = 10;
const ALLOWED_ROLES = ["Admin", "Operator", "Kab/Kota", "Pimpinan"];

exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: { exclude: ["password"] },
      order: [["id", "ASC"]],
    });
    res.json(users);
  } catch (error) {
    console.error("[userController.getAllUsers] Error:", error);
    res
      .status(500)
      .json({ message: "Gagal memuat daftar pengguna: " + error.message });
  }
};

exports.createUser = async (req, res) => {
  try {
    const { nama, username, email, password, role, status, kabKota } = req.body;

    if (!nama || !nama.trim() || !username || !username.trim()) {
      return res
        .status(400)
        .json({ message: "Nama lengkap dan username wajib diisi." });
    }

    const cleanUsername = username.trim().toLowerCase();
    const existing = await User.findOne({ where: { username: cleanUsername } });
    if (existing) {
      return res
        .status(400)
        .json({ message: `Username "${cleanUsername}" sudah digunakan.` });
    }

    const finalRole = ALLOWED_ROLES.includes(role) ? role : "Operator";
    if (finalRole === "Kab/Kota" && (!kabKota || !kabKota.trim())) {
      return res
        .status(400)
        .json({ message: "Wilayah Kab/Kota wajib diisi untuk role Kab/Kota." });
    }

    const rawPassword =
      password && password.trim() ? password.trim() : "password123";
    const hashedPassword = await bcrypt.hash(rawPassword, SALT_ROUNDS);

    const user = await User.create({
      nama: nama.trim(),
      username: cleanUsername,
      email: email && email.trim() ? email.trim() : null,
      password: hashedPassword,
      role: finalRole,
      status: status === "Nonaktif" ? "Nonaktif" : "Aktif",
      kabKota: finalRole === "Kab/Kota" ? kabKota.trim() : null,
    });

    await AuditTrail.create({
      userId: req.user?.id || null,
      modul: "Manajemen Pengguna",
      aksi: "TAMBAH",
      entitas: `${user.username} (${user.role})`,
      alasan: `Menambahkan akun pengguna baru: ${user.nama}`,
    });

    const { password: _, ...safeUser } = user.toJSON();
    res
      .status(201)
      .json({ message: "Pengguna berhasil ditambahkan", data: safeUser });
  } catch (error) {
    console.error("[userController.createUser] Error:", error);
    res
      .status(400)
      .json({ message: "Gagal menambahkan pengguna: " + error.message });
  }
};

exports.updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { nama, username, email, password, role, status, kabKota } = req.body;

    const user = await User.findByPk(id);
    if (!user) {
      return res
        .status(404)
        .json({ message: "Data pengguna tidak ditemukan." });
    }

    if (!nama || !nama.trim() || !username || !username.trim()) {
      return res
        .status(400)
        .json({ message: "Nama lengkap dan username wajib diisi." });
    }

    const cleanUsername = username.trim().toLowerCase();
    const duplicate = await User.findOne({
      where: {
        username: cleanUsername,
        id: { [Op.ne]: id },
      },
    });
    if (duplicate) {
      return res.status(400).json({
        message: `Username "${cleanUsername}" sudah digunakan akun lain.`,
      });
    }

    const finalRole = ALLOWED_ROLES.includes(role) ? role : user.role;
    if (finalRole === "Kab/Kota" && (!kabKota || !kabKota.trim())) {
      return res
        .status(400)
        .json({ message: "Wilayah Kab/Kota wajib diisi untuk role Kab/Kota." });
    }

    const finalStatus = status === "Nonaktif" ? "Nonaktif" : "Aktif";
    if (Number(req.user?.id) === Number(id) && finalStatus === "Nonaktif") {
      return res
        .status(400)
        .json({ message: "Anda tidak dapat menonaktifkan akun Anda sendiri." });
    }

    const updatePayload = {
      nama: nama.trim(),
      username: cleanUsername,
      email: email && email.trim() ? email.trim() : null,
      role: finalRole,
      status: finalStatus,
      kabKota: finalRole === "Kab/Kota" ? kabKota.trim() : null,
    };

    let passwordChanged = false;
    if (password && password.trim()) {
      updatePayload.password = await bcrypt.hash(password.trim(), SALT_ROUNDS);
      passwordChanged = true;
    }

    await user.update(updatePayload);

    await AuditTrail.create({
      userId: req.user?.id || null,
      modul: "Manajemen Pengguna",
      aksi: "UBAH",
      entitas: `${user.username} (${user.role})`,
      alasan: passwordChanged
        ? `Memperbarui data pengguna & mereset password (${user.status})`
        : `Memperbarui data pengguna (${user.status})`,
    });

    const { password: _, ...safeUser } = user.toJSON();
    res.json({ message: "Data pengguna berhasil diperbarui", data: safeUser });
  } catch (error) {
    console.error(
      `[userController.updateUser] Error (ID: ${req.params.id}):`,
      error,
    );
    res
      .status(400)
      .json({ message: "Gagal memperbarui pengguna: " + error.message });
  }
};

exports.toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findByPk(id);

    if (!user) {
      return res
        .status(404)
        .json({ message: "Data pengguna tidak ditemukan." });
    }

    if (Number(req.user?.id) === Number(id)) {
      return res
        .status(400)
        .json({ message: "Anda tidak dapat menonaktifkan akun Anda sendiri." });
    }

    const nextStatus = user.status === "Aktif" ? "Nonaktif" : "Aktif";
    await user.update({ status: nextStatus });

    await AuditTrail.create({
      userId: req.user?.id || null,
      modul: "Manajemen Pengguna",
      aksi: nextStatus === "Aktif" ? "AKTIFKAN" : "NONAKTIFKAN",
      entitas: `${user.username} (${user.role})`,
      alasan: `Mengubah status akun ${user.nama} menjadi ${nextStatus}`,
    });

    const { password: _, ...safeUser } = user.toJSON();
    res.json({
      message: `Akun berhasil ${nextStatus === "Aktif" ? "diaktifkan" : "dinonaktifkan"}`,
      data: safeUser,
    });
  } catch (error) {
    console.error(
      `[userController.toggleUserStatus] Error (ID: ${req.params.id}):`,
      error,
    );
    res
      .status(400)
      .json({ message: "Gagal mengubah status pengguna: " + error.message });
  }
};
exports.registerUser = async (req, res) => {
  try {
    const { username, password, role, kabKota } = req.body;

    if (!username || !username.trim()) {
      return res
        .status(400)
        .json({ message: "Nama pengguna wajib diisi." });
    }

    if (!password || password.trim().length < 6) {
      return res
        .status(400)
        .json({ message: "Kata sandi wajib diisi minimal 6 karakter." });
    }

    const cleanUsername = username.trim().toLowerCase();
    const existing = await User.findOne({ where: { username: cleanUsername } });
    if (existing) {
      return res.status(400).json({
        message: `Nama pengguna "${cleanUsername}" sudah terdaftar. Gunakan nama pengguna lain.`,
      });
    }

    // Batasi peran pendaftaran mandiri hanya untuk Operator atau Kab/Kota
    const PUBLIC_ROLES = ["Operator", "Kab/Kota"];
    if (!PUBLIC_ROLES.includes(role)) {
      return res.status(400).json({
        message: "Peran pengguna hanya boleh Operator atau Kabupaten/Kota.",
      });
    }

    if (role === "Kab/Kota" && (!kabKota || !kabKota.trim())) {
      return res.status(400).json({
        message: "Instansi Kabupaten/Kota wajib dipilih untuk peran Kabupaten/Kota.",
      });
    }

    const hashedPassword = await bcrypt.hash(password.trim(), SALT_ROUNDS);
    const defaultNama =
      role === "Kab/Kota" ? kabKota.trim() : cleanUsername;

    const user = await User.create({
      nama: defaultNama,
      username: cleanUsername,
      email: null,
      password: hashedPassword,
      role,
      status: "Nonaktif", // Menunggu aktivasi Admin di menu Manajemen Pengguna
      kabKota: role === "Kab/Kota" ? kabKota.trim() : null,
    });

    await AuditTrail.create({
      userId: null,
      modul: "Autentikasi",
      aksi: "DAFTAR",
      entitas: `${user.username} (${user.role})`,
      alasan: `Pendaftaran akun mandiri baru (menunggu aktivasi Admin)`,
    });

    const { password: _, ...safeUser } = user.toJSON();
    res.status(201).json({
      message:
        "Pendaftaran akun berhasil. Menunggu aktivasi dari Administrator.",
      data: safeUser,
    });
  } catch (error) {
    console.error("[userController.registerUser] Error:", error);
    res
      .status(500)
      .json({ message: "Gagal mendaftarkan akun: " + error.message });
  }
};