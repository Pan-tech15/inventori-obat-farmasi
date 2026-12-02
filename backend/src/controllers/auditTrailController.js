const { AuditTrail, User } = require("../models");
const { Op } = require("sequelize");

exports.getAllLogs = async (req, res) => {
  try {
    const logs = await AuditTrail.findAll({
      include: [
        {
          model: User,
          as: "user",
          attributes: ["id", "nama", "username", "role"],
        },
      ],
      order: [["createdAt", "DESC"]],
      limit: 500,
    });
    res.json(logs);
  } catch (error) {
    console.error("[auditTrailController.getAllLogs] Error:", error);
    res.status(500).json({ message: "Gagal memuat audit trail: " + error.message });
  }
};

exports.getLoginHistory = async (req, res) => {
  try {
    const logs = await AuditTrail.findAll({
      where: {
        modul: "Autentikasi",
        aksi: { [Op.in]: ["LOGIN_BERHASIL", "LOGIN_GAGAL", "LOGIN_DITOLAK"] },
      },
      include: [
        {
          model: User,
          as: "user",
          attributes: ["id", "nama", "username", "role"],
        },
      ],
      order: [["createdAt", "DESC"]],
      limit: 500,
    });
    res.json(logs);
  } catch (error) {
    console.error("[auditTrailController.getLoginHistory] Error:", error);
    res.status(500).json({ message: "Gagal memuat riwayat login: " + error.message });
  }
};

exports.logAdminAction = async (req, res) => {
  try {
    const { modul, aksi, entitas, alasan } = req.body;
    if (!modul || !aksi) {
      return res.status(400).json({ message: "Modul dan aksi wajib diisi." });
    }

    const log = await AuditTrail.create({
      userId: req.user?.id || null,
      modul: modul.trim(),
      aksi: aksi.trim(),
      entitas: entitas ? entitas.trim() : "-",
      alasan: alasan ? alasan.trim() : "-",
    });

    res.status(201).json({ message: "Log berhasil dicatat", data: log });
  } catch (error) {
    console.error("[auditTrailController.logAdminAction] Error:", error);
    res.status(400).json({ message: "Gagal mencatat log: " + error.message });
  }
};