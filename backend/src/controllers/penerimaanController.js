const {
  Penerimaan,
  PenerimaanItem,
  Obat,
  BatchObat,
  Transaksi,
  sequelize,
} = require("../models");

// ============================================================
// GET: Daftar Penerimaan
// ============================================================
exports.getAllPenerimaan = async (req, res, next) => {
  try {
    const data = await Penerimaan.findAll({
      include: [
        {
          model: PenerimaanItem,
          as: "items",
          include: [
            {
              model: Obat,
              as: "obat",
              attributes: ["id", "kode", "nama", "satuan"],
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
// POST: Buat Penerimaan Baru (Otomatis Tambah Stok & Transaksi)
// ============================================================
exports.createPenerimaan = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { noSPB, noSBBK, tanggal, asal, sumberAnggaran, catatan, items } =
      req.body;

    // Validasi dasar
    if (!noSPB || !tanggal || !items || items.length === 0) {
      await t.rollback();
      return res
        .status(400)
        .json({ message: "No SPB, tanggal, dan minimal 1 item wajib diisi" });
    }

    // Cek duplikasi No SPB
    const existing = await Penerimaan.findOne({ where: { noSPB } });
    if (existing) {
      await t.rollback();
      return res
        .status(409)
        .json({ message: "Nomor SPB sudah pernah digunakan" });
    }

    // Analisis Status (Discrepancy / Parsial / Selesai)
    let hasDiscrepancy = false;
    let hasParsial = false;

    for (const item of items) {
      if (item.jumlahDiterima > item.jumlahDokumen) hasDiscrepancy = true;
      if (item.jumlahDiterima < item.jumlahDokumen) hasParsial = true;
    }

    // Prioritas status: Discrepancy > Parsial > Selesai
    const finalStatus = hasDiscrepancy
      ? "discrepancy"
      : hasParsial
        ? "parsial"
        : "selesai";

    // Buat Header Penerimaan
    const penerimaan = await Penerimaan.create(
      {
        noSPB,
        noSBBK: noSBBK || "-",
        tanggal,
        asal: asal || "Kemenkes RI",
        sumberAnggaran: sumberAnggaran || "APBN",
        status: finalStatus,
        catatan: catatan || "",
        userId: req.user.id,
      },
      { transaction: t },
    );

    // Simpan Items
    const itemsData = items.map((i) => ({
      penerimaanId: penerimaan.id,
      obatId: i.obatId,
      noBatch: i.noBatch,
      expiry: i.expiry,
      jumlahDokumen: i.jumlahDokumen,
      jumlahDiterima: i.jumlahDiterima,
      hargaSatuan: i.hargaSatuan,
      pabrik: i.pabrik || "-",
    }));
    await PenerimaanItem.bulkCreate(itemsData, { transaction: t });

    // LOGIKA STOK & TRANSAKSI (Hanya jika status 'selesai')
    // Sesuai kesepakatan: Discrepancy/Parsial tidak langsung menambah stok
    if (finalStatus === "selesai") {
      for (const item of items) {
        // Cek apakah batch ini sudah ada di database
        let batch = await BatchObat.findOne({
          where: { noBatch: item.noBatch, obatId: item.obatId },
          transaction: t,
          lock: t.LOCK.UPDATE,
        });

        if (batch) {
          // Jika ada, tambah stoknya
          await batch.increment("stok", {
            by: item.jumlahDiterima,
            transaction: t,
          });
        } else {
          // Jika belum ada, buat Batch Baru
          batch = await BatchObat.create(
            {
              obatId: item.obatId,
              noBatch: item.noBatch,
              expiry: item.expiry,
              stok: item.jumlahDiterima,
              hargaSatuan: item.hargaSatuan,
              pabrik: item.pabrik || "-",
              sumberAnggaran: sumberAnggaran || "APBN",
              status: "normal",
            },
            { transaction: t },
          );
        }

        // Catat ke Jurnal Transaksi (Masuk)
        await Transaksi.create(
          {
            tanggal,
            jenis: "Penerimaan",
            referensi: noSPB,
            obatId: item.obatId,
            batchId: batch.id,
            masuk: item.jumlahDiterima,
            keluar: 0,
            keterangan: `Penerimaan dari ${asal || "Kemenkes RI"}`,
            userId: req.user.id,
          },
          { transaction: t },
        );
      }
    }

    await t.commit();
    res.status(201).json({
      message: `Penerimaan berhasil dibuat dengan status: ${finalStatus}`,
      data: penerimaan,
    });
  } catch (err) {
    await t.rollback();
    console.error("[penerimaanController.createPenerimaan]", err);
    next(err);
  }
};

// ============================================================
// GET: Detail Penerimaan
// ============================================================
exports.getPenerimaanById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = await Penerimaan.findByPk(id, {
      include: [
        {
          model: PenerimaanItem,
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
          model: require("../models").User,
          as: "petugas",
          attributes: ["id", "nama"],
        },
      ],
    });

    if (!data) {
      return res.status(404).json({ message: "Penerimaan tidak ditemukan" });
    }
    res.json(data);
  } catch (err) {
    console.error("[penerimaanController.getPenerimaanById]", err);
    next(err);
  }
};

// ============================================================
// POST: Selesaikan Penerimaan (Resolve Discrepancy/Parsial)
// ============================================================
// ============================================================
// POST: Selesaikan Penerimaan (Resolve Discrepancy/Parsial)
// ============================================================
exports.resolvePenerimaan = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { tindakanResolusi, catatanResolusi, items } = req.body;

    if (!items || items.length === 0) {
      await t.rollback();
      return res
        .status(400)
        .json({ message: "Data item untuk resolusi tidak ditemukan." });
    }

    const penerimaan = await Penerimaan.findByPk(id, { transaction: t });
    if (!penerimaan) {
      await t.rollback();
      return res.status(404).json({ message: "Penerimaan tidak ditemukan" });
    }

    if (penerimaan.status === "selesai") {
      await t.rollback();
      return res
        .status(400)
        .json({ message: "Penerimaan ini sudah berstatus Selesai." });
    }

    // Simpan tindakan resolusi ke header penerimaan
    await penerimaan.update(
      { tindakanResolusi, catatanResolusi },
      { transaction: t },
    );

    // Proses setiap item
    for (const itemPayload of items) {
      const itemDb = await PenerimaanItem.findByPk(itemPayload.id, {
        transaction: t,
      });
      if (!itemDb) continue;

      // Update jumlahFinalMasuk di item
      await itemDb.update(
        { jumlahFinalMasuk: itemPayload.jumlahFinalMasuk },
        { transaction: t },
      );

      // Logika Stok: Hanya tambahkan ke batch jika jumlahFinalMasuk > 0
      if (itemPayload.jumlahFinalMasuk > 0) {
        let batch = await BatchObat.findOne({
          where: { noBatch: itemDb.noBatch, obatId: itemDb.obatId },
          transaction: t,
          lock: t.LOCK.UPDATE,
        });

        if (batch) {
          await batch.increment("stok", {
            by: itemPayload.jumlahFinalMasuk,
            transaction: t,
          });
        } else {
          batch = await BatchObat.create(
            {
              obatId: itemDb.obatId,
              noBatch: itemDb.noBatch,
              expiry: itemDb.expiry,
              stok: itemPayload.jumlahFinalMasuk,
              hargaSatuan: itemDb.hargaSatuan,
              pabrik: itemDb.pabrik || "-",
              sumberAnggaran: penerimaan.sumberAnggaran || "APBN",
              status: "normal",
            },
            { transaction: t },
          );
        }

        // Catat jurnal transaksi
        await Transaksi.create(
          {
            tanggal: new Date().toLocaleDateString("en-CA"),
            jenis: "Penerimaan",
            referensi: penerimaan.noSPB,
            obatId: itemDb.obatId,
            batchId: batch.id,
            masuk: itemPayload.jumlahFinalMasuk,
            keluar: 0,
            keterangan: `Resolusi Penerimaan (${tindakanResolusi}). ${catatanResolusi || ""}`,
            userId: req.user.id,
          },
          { transaction: t },
        );
      }
    }

    // Ubah status menjadi selesai
    await penerimaan.update({ status: "selesai" }, { transaction: t });

    await t.commit();
    res.json({
      message: "Penerimaan berhasil diselesaikan dan stok telah disesuaikan.",
    });
  } catch (err) {
    await t.rollback();
    console.error("[penerimaanController.resolvePenerimaan]", err);
    next(err);
  }
};
// ============================================================
// GET: Daftar Penerimaan
// ============================================================
exports.getAllPenerimaan = async (req, res, next) => {
  try {
    const data = await Penerimaan.findAll({
      include: [
        {
          model: PenerimaanItem,
          as: "items",
          include: [
            {
              model: Obat,
              as: "obat",
              attributes: ["id", "kode", "nama", "satuan", "jenis", "program"],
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
