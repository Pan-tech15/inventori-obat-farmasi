const {
  Penyesuaian,
  PenyesuaianItem,
  BatchObat,
  Transaksi,
  sequelize,
} = require("../models");

// Helper Generate Nomor (Format: ADJ-YYYYMMDD-XXX atau SO-YYYYMM-XXX)
const generateNomor = async (tipe, transaction) => {
  const date = new Date();
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const prefix =
    tipe === "opname" ? `SO-${yyyy}${mm}-` : `ADJ-${yyyy}${mm}${dd}-`;

  const count = await Penyesuaian.count({
    where: { tipe },
    transaction,
  });

  return `${prefix}${String(count + 1).padStart(3, "0")}`;
};

// ============================================================
// GET: Daftar Penyesuaian
// ============================================================
exports.getAllPenyesuaian = async (req, res, next) => {
  try {
    const data = await Penyesuaian.findAll({
      include: [
        {
          model: PenyesuaianItem,
          as: "items",
          include: [
            {
              model: BatchObat,
              as: "batch",
              attributes: ["id", "noBatch", "expiry"],
            },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
    });
    res.json(data);
  } catch (err) {
    next(err);
  }
};

// ============================================================
// POST: Buat Penyesuaian Baru (Opname / Manual)
// ============================================================
exports.createPenyesuaian = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { tipe, tanggal, catatan, items } = req.body;

    if (!tipe || !["opname", "manual"].includes(tipe)) {
      await t.rollback();
      return res
        .status(400)
        .json({ message: 'Tipe harus "opname" atau "manual"' });
    }

    if (!items || items.length === 0) {
      await t.rollback();
      return res.status(400).json({ message: "Minimal 1 item wajib diisi" });
    }

    const nomor = await generateNomor(tipe, t);

    // Buat Header
    const penyesuaian = await Penyesuaian.create(
      {
        nomor,
        tipe,
        tanggal,
        catatan: catatan || "",
        userId: req.user.id,
      },
      { transaction: t },
    );

    // Proses Items
    for (const item of items) {
      const batch = await BatchObat.findByPk(item.batchId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!batch) {
        throw {
          status: 404,
          message: `Batch ID ${item.batchId} tidak ditemukan`,
        };
      }

      const stokSistem = batch.stok;
      const stokFisik = Number(item.stokFisik);
      const selisih = stokFisik - stokSistem;

      // Simpan Item
      await PenyesuaianItem.create(
        {
          penyesuaianId: penyesuaian.id,
          batchId: item.batchId,
          stokSistem,
          stokFisik,
          selisih,
          kategoriAlasan: item.kategoriAlasan || "-",
          alasan: item.alasan || "-",
        },
        { transaction: t },
      );

      // Update Stok Batch (Langsung set ke stok fisik)
      await batch.update({ stok: stokFisik }, { transaction: t });

      // Catat Transaksi (Hanya jika ada selisih)
      if (selisih !== 0) {
        await Transaksi.create(
          {
            tanggal,
            jenis: "Adjustment",
            referensi: nomor,
            obatId: batch.obatId,
            batchId: batch.id,
            masuk: selisih > 0 ? selisih : 0,
            keluar: selisih < 0 ? Math.abs(selisih) : 0,
            keterangan: `Penyesuaian (${tipe}) - ${item.kategoriAlasan || "Lainnya"}: ${item.alasan || ""}`,
            userId: req.user.id,
          },
          { transaction: t },
        );
      }
    }

    await t.commit();
    res
      .status(201)
      .json({
        message: `Dokumen ${nomor} berhasil disimpan. Stok telah disesuaikan.`,
        data: penyesuaian,
      });
  } catch (err) {
    await t.rollback();
    console.error("[penyesuaianController.createPenyesuaian]", err);
    if (err.status)
      return res.status(err.status).json({ message: err.message });
    next(err);
  }
};
