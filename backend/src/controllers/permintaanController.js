const {
  Permintaan,
  PermintaanItem,
  Obat,
  User,
  sequelize,
} = require("../models");

// ============================================================
// GET: Ambil daftar permintaan (dengan filter berdasarkan role)
// ============================================================
exports.getAllPermintaan = async (req, res, next) => {
  try {
    const { role, kabKota } = req.user;
    const { status } = req.query;

    const where = {};
    if (status) where.status = status;

    // Kab/Kota hanya bisa lihat miliknya sendiri
    if (role === "Kab/Kota") {
      where.kabKota = kabKota;
    }
    // Admin & Operator bisa lihat semua

    const data = await Permintaan.findAll({
      where,
      include: [
        {
          model: PermintaanItem,
          as: "items",
          include: [
            {
              model: Obat,
              as: "obat",
              attributes: ["id", "kode", "nama", "satuan"],
            },
          ],
        },
        {
          model: User,
          as: "pembuat",
          attributes: ["id", "nama", "username"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    res.json(data);
  } catch (err) {
    console.error("[permintaanController.getAllPermintaan]", err);
    next(err);
  }
};

// ============================================================
// GET: Detail satu permintaan
// ============================================================
exports.getPermintaanById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = await Permintaan.findByPk(id, {
      include: [
        {
          model: PermintaanItem,
          as: "items",
          include: [{ model: Obat, as: "obat" }],
        },
        { model: User, as: "pembuat", attributes: ["id", "nama", "username"] },
      ],
    });

    if (!data) {
      return res.status(404).json({ message: "Permintaan tidak ditemukan" });
    }

    // Kab/Kota hanya boleh akses milik sendiri
    if (req.user.role === "Kab/Kota" && data.kabKota !== req.user.kabKota) {
      return res
        .status(403)
        .json({ message: "Anda tidak berhak melihat permintaan ini" });
    }

    res.json(data);
  } catch (err) {
    console.error("[permintaanController.getPermintaanById]", err);
    next(err);
  }
};

// ============================================================
// POST: Buat permintaan baru (khusus Kab/Kota)
// ============================================================
exports.createPermintaan = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { nomorSurat, tanggal, catatan, items } = req.body;

    // Validasi
    if (!nomorSurat || !tanggal || !items || items.length === 0) {
      await t.rollback();
      return res.status(400).json({
        message: "Nomor surat, tanggal, dan minimal 1 item wajib diisi",
      });
    }

    // Validasi setiap item
    for (const item of items) {
      if (!item.obatId || !item.jumlahDiminta || item.jumlahDiminta <= 0) {
        await t.rollback();
        return res.status(400).json({
          message: "Setiap item wajib memiliki obatId dan jumlah > 0",
        });
      }
    }

    // Cek nomor surat unik
    const existing = await Permintaan.findOne({ where: { nomorSurat } });
    if (existing) {
      await t.rollback();
      return res
        .status(409)
        .json({ message: "Nomor surat sudah pernah digunakan" });
    }

    // Buat permintaan
    const permintaan = await Permintaan.create(
      {
        nomorSurat,
        tanggal,
        kabKota: req.user.kabKota, // otomatis dari token
        status: "pending",
        catatan: catatan || "",
        userId: req.user.id,
      },
      { transaction: t },
    );

    // Buat item-item
    const itemsData = items.map((item) => ({
      permintaanId: permintaan.id,
      obatId: item.obatId,
      jumlahDiminta: item.jumlahDiminta,
    }));
    await PermintaanItem.bulkCreate(itemsData, { transaction: t });

    await t.commit();

    // Ambil ulang dengan relasi
    const result = await Permintaan.findByPk(permintaan.id, {
      include: [
        {
          model: PermintaanItem,
          as: "items",
          include: [{ model: Obat, as: "obat" }],
        },
      ],
    });

    res
      .status(201)
      .json({ message: "Permintaan berhasil dibuat", data: result });
  } catch (err) {
    await t.rollback();
    console.error("[permintaanController.createPermintaan]", err);
    next(err);
  }
};
// ============================================================
// GET: Ambil daftar permintaan (dengan filter berdasarkan role)
// ============================================================
exports.getAllPermintaan = async (req, res, next) => {
  try {
    const { role, kabKota } = req.user;
    const { status } = req.query;

    const where = {};
    if (status) where.status = status;

    // Kab/Kota hanya bisa lihat miliknya sendiri
    if (role === "Kab/Kota") {
      where.kabKota = kabKota;
    }
    // Admin & Operator bisa lihat semua

    const data = await Permintaan.findAll({
      where,
      include: [
        {
          model: PermintaanItem,
          as: "items",
          include: [
            {
              model: Obat,
              as: "obat",
              attributes: ["id", "kode", "nama", "satuan", "jenis", "program"],
            },
          ],
        },
        {
          model: User,
          as: "pembuat",
          attributes: ["id", "nama", "username"],
        },
      ],
      order: [["createdAt", "DESC"]],
    });

    res.json(data);
  } catch (err) {
    console.error("[permintaanController.getAllPermintaan]", err);
    next(err);
  }
};
