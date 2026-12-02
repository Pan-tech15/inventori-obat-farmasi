const { Referensi, AuditTrail } = require("../models");

exports.getAllReferensi = async (req, res) => {
  try {
    const data = await Referensi.findAll({ order: [["id", "ASC"]] });
    res.json(data);
  } catch (error) {
    console.error("[referensiController.getAllReferensi] Error:", error);
    res
      .status(500)
      .json({ message: "Gagal memuat semua referensi: " + error.message });
  }
};

exports.getReferensiByTipe = async (req, res) => {
  try {
    const { tipe } = req.params;
    const data = await Referensi.findAll({
      where: { tipe },
      order: [["id", "ASC"]],
    });
    res.json(data);
  } catch (error) {
    console.error(
      `[referensiController.getReferensiByTipe] Error (tipe: ${req.params.tipe}):`,
      error,
    );
    res
      .status(500)
      .json({ message: "Gagal memuat referensi: " + error.message });
  }
};

exports.createReferensi = async (req, res) => {
  try {
    const { tipe, nama, keterangan } = req.body;

    if (!tipe || !nama || !nama.trim()) {
      return res
        .status(400)
        .json({ message: "Tipe dan nama referensi wajib diisi." });
    }

    const ref = await Referensi.create({
      tipe: tipe.trim(),
      nama: nama.trim(),
      keterangan: keterangan ? keterangan.trim() : "-",
    });

    await AuditTrail.create({
      userId: req.user?.id || null,
      modul: "Master Referensi",
      aksi: "TAMBAH",
      entitas: `[${ref.tipe}] ${ref.nama}`,
      alasan: "Menambahkan item referensi baru",
    });

    res
      .status(201)
      .json({ message: "Referensi berhasil ditambahkan", data: ref });
  } catch (error) {
    console.error("[referensiController.createReferensi] Error:", error);
    res
      .status(400)
      .json({ message: "Gagal menambahkan referensi: " + error.message });
  }
};

exports.updateReferensi = async (req, res) => {
  try {
    const { id } = req.params;
    const { nama, keterangan } = req.body;

    const ref = await Referensi.findByPk(id);
    if (!ref) {
      return res
        .status(404)
        .json({ message: "Data referensi tidak ditemukan." });
    }

    if (!nama || !nama.trim()) {
      return res.status(400).json({ message: "Nama referensi wajib diisi." });
    }

    await ref.update({
      nama: nama.trim(),
      keterangan: keterangan !== undefined ? keterangan.trim() : ref.keterangan,
    });

    await AuditTrail.create({
      userId: req.user?.id || null,
      modul: "Master Referensi",
      aksi: "UBAH",
      entitas: `[${ref.tipe}] ${ref.nama}`,
      alasan: "Memperbarui data referensi",
    });

    res.json({ message: "Referensi berhasil diperbarui", data: ref });
  } catch (error) {
    console.error(
      `[referensiController.updateReferensi] Error (ID: ${req.params.id}):`,
      error,
    );
    res
      .status(400)
      .json({ message: "Gagal memperbarui referensi: " + error.message });
  }
};
