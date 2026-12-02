const { Obat, AuditTrail } = require("../models");
const { Op } = require("sequelize");

exports.getAllObat = async (req, res) => {
  try {
    const obat = await Obat.findAll({ order: [["createdAt", "DESC"]] });
    res.json(obat);
  } catch (error) {
    console.error("[obatController.getAllObat] Error:", error);
    res
      .status(500)
      .json({ message: "Gagal memuat daftar obat: " + error.message });
  }
};

exports.createObat = async (req, res) => {
  try {
    const { kode, nama, zatAktif, satuan, jenis, program, stokMin, status } =
      req.body;

    if (!kode || !kode.trim() || !nama || !nama.trim()) {
      return res
        .status(400)
        .json({ message: "Kode dan nama obat wajib diisi." });
    }

    const existing = await Obat.findOne({ where: { kode: kode.trim() } });
    if (existing) {
      return res
        .status(400)
        .json({ message: `Kode obat "${kode.trim()}" sudah terdaftar.` });
    }

    const finalJenis = jenis || "Buffer";
    const finalProgram =
      finalJenis === "Program"
        ? program && program !== "Umum"
          ? program
          : "TBC"
        : "Umum";

    const obat = await Obat.create({
      kode: kode.trim(),
      nama: nama.trim(),
      zatAktif: zatAktif ? zatAktif.trim() : null,
      satuan: satuan || "Tablet",
      jenis: finalJenis,
      program: finalProgram,
      stokMin: Number(stokMin) || 0,
      status: status || "Aktif",
    });

    await AuditTrail.create({
      userId: req.user?.id || null,
      modul: "Master Obat",
      aksi: "TAMBAH",
      entitas: `${obat.kode} - ${obat.nama}`,
      alasan: `Menambahkan obat baru (${obat.jenis})`,
    });

    res.status(201).json({ message: "Obat berhasil ditambahkan", data: obat });
  } catch (error) {
    console.error("[obatController.createObat] Error:", error);
    res
      .status(400)
      .json({ message: "Gagal menambahkan obat: " + error.message });
  }
};

exports.updateObat = async (req, res) => {
  try {
    const { id } = req.params;
    const { kode, nama, zatAktif, satuan, jenis, program, stokMin, status } =
      req.body;

    const obat = await Obat.findByPk(id);
    if (!obat) {
      return res.status(404).json({ message: "Data obat tidak ditemukan." });
    }

    if (!kode || !kode.trim() || !nama || !nama.trim()) {
      return res
        .status(400)
        .json({ message: "Kode dan nama obat wajib diisi." });
    }

    const duplicate = await Obat.findOne({
      where: {
        kode: kode.trim(),
        id: { [Op.ne]: id },
      },
    });
    if (duplicate) {
      return res
        .status(400)
        .json({
          message: `Kode obat "${kode.trim()}" sudah digunakan oleh obat lain.`,
        });
    }

    const finalJenis = jenis || obat.jenis;
    const finalProgram =
      finalJenis === "Program"
        ? program && program !== "Umum"
          ? program
          : "TBC"
        : "Umum";

    await obat.update({
      kode: kode.trim(),
      nama: nama.trim(),
      zatAktif: zatAktif ? zatAktif.trim() : null,
      satuan: satuan || obat.satuan,
      jenis: finalJenis,
      program: finalProgram,
      stokMin: Number(stokMin) ?? obat.stokMin,
      status: status || obat.status,
    });

    await AuditTrail.create({
      userId: req.user?.id || null,
      modul: "Master Obat",
      aksi: "UBAH",
      entitas: `${obat.kode} - ${obat.nama}`,
      alasan: `Memperbarui data master obat (Status: ${obat.status})`,
    });

    res.json({ message: "Data obat berhasil diperbarui", data: obat });
  } catch (error) {
    console.error(
      `[obatController.updateObat] Error (ID: ${req.params.id}):`,
      error,
    );
    res
      .status(400)
      .json({ message: "Gagal memperbarui obat: " + error.message });
  }
};
