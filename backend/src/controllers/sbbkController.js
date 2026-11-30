const {
  SBBK,
  SBBKItem,
  Permintaan,
  PermintaanItem,
  BatchObat,
  Obat,
  User,
  Transaksi,
  sequelize,
} = require("../models");
const { Op } = require("sequelize");

// ============================================================
// Helper: Generate nomor SBBK otomatis (Format: SBBK-YYYY-NNNN)
// ============================================================
const generateNomorSBBK = async (transaction) => {
  const tahun = new Date().getFullYear();
  const prefix = `SBBK-${tahun}-`;

  const last = await SBBK.findOne({
    where: { nomor: { [Op.like]: `${prefix}%` } },
    order: [["nomor", "DESC"]],
    transaction,
  });

  let urutan = 1;
  if (last) {
    const lastNum = parseInt(last.nomor.split("-")[2], 10);
    urutan = lastNum + 1;
  }

  return `${prefix}${String(urutan).padStart(4, "0")}`;
};

// ============================================================
// Helper: Validasi alokasi item SBBK terhadap permintaan & stok
// ============================================================
const validateAlokasi = async (permintaanId, items, transaction) => {
  const permintaan = await Permintaan.findByPk(permintaanId, {
    include: [{ model: PermintaanItem, as: "items" }],
    transaction,
  });

  if (!permintaan) {
    throw { status: 404, message: "Permintaan tidak ditemukan" };
  }

  // Group item SBBK by obatId
  const alokasiByObat = {};
  for (const item of items) {
    if (!alokasiByObat[item.obatId]) alokasiByObat[item.obatId] = 0;
    alokasiByObat[item.obatId] += Number(item.jumlah);
  }

  // Validasi setiap item permintaan harus teralokasi tepat
  for (const permintaanItem of permintaan.items) {
    const totalAlokasi = alokasiByObat[permintaanItem.obatId] || 0;
    if (totalAlokasi !== permintaanItem.jumlahDiminta) {
      const obat = await Obat.findByPk(permintaanItem.obatId, { transaction });
      throw {
        status: 400,
        message: `Alokasi obat "${obat?.nama || permintaanItem.obatId}" tidak sesuai. Diminta ${permintaanItem.jumlahDiminta}, dialokasikan ${totalAlokasi}. Total alokasi per obat harus sama dengan jumlah diminta.`,
      };
    }
  }

  // Cek tidak ada alokasi untuk obat yang tidak diminta
  for (const obatId of Object.keys(alokasiByObat)) {
    const exists = permintaan.items.find((pi) => pi.obatId === Number(obatId));
    if (!exists) {
      throw {
        status: 400,
        message: `Obat dengan ID ${obatId} tidak ada dalam permintaan`,
      };
    }
  }

  // Validasi setiap batch
  for (const item of items) {
    const batch = await BatchObat.findByPk(item.batchId, { transaction });
    if (!batch) {
      throw {
        status: 404,
        message: `Batch ID ${item.batchId} tidak ditemukan`,
      };
    }
    if (batch.obatId !== item.obatId) {
      throw {
        status: 400,
        message: `Batch ${batch.noBatch} bukan milik obat yang dipilih`,
      };
    }
    if (batch.status === "expired") {
      throw {
        status: 400,
        message: `Batch ${batch.noBatch} sudah kedaluwarsa`,
      };
    }
    if (Number(item.jumlah) > batch.stok) {
      throw {
        status: 400,
        message: `Jumlah ${item.jumlah} melebihi stok batch ${batch.noBatch} (tersedia ${batch.stok})`,
      };
    }
    if (Number(item.jumlah) <= 0) {
      throw { status: 400, message: "Jumlah per item harus lebih dari 0" };
    }
  }

  return permintaan;
};

// ============================================================
// GET: Daftar SBBK
// ============================================================
exports.getAllSBBK = async (req, res, next) => {
  try {
    const { status } = req.query;
    const where = {};
    if (status) where.status = status;

    const data = await SBBK.findAll({
      where,
      include: [
        {
          model: SBBKItem,
          as: "items",
          include: [
            {
              model: Obat,
              as: "obat",
              attributes: ["id", "kode", "nama", "satuan", "jenis", "program"],
            },
            {
              model: BatchObat,
              as: "batch",
              attributes: ["id", "noBatch", "expiry"],
            },
          ],
        },
        {
          model: Permintaan,
          as: "permintaan",
          attributes: ["id", "nomorSurat"],
        },
        { model: User, as: "pembuat", attributes: ["id", "nama"] },
      ],
      order: [["createdAt", "DESC"]],
    });

    res.json(data);
  } catch (err) {
    console.error("[sbbkController.getAllSBBK]", err);
    next(err);
  }
};

// ============================================================
// GET: Detail SBBK (Termasuk relasi PermintaanItem untuk Form Edit)
// ============================================================
exports.getSBBKById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = await SBBK.findByPk(id, {
      include: [
        {
          model: SBBKItem,
          as: "items",
          include: [
            { model: Obat, as: "obat" },
            { model: BatchObat, as: "batch" },
          ],
        },
        {
          model: Permintaan,
          as: "permintaan",
          include: [
            {
              model: PermintaanItem,
              as: "items",
              include: [{ model: Obat, as: "obat" }],
            },
          ],
        },
        { model: User, as: "pembuat", attributes: ["id", "nama"] },
      ],
    });

    if (!data) {
      return res.status(404).json({ message: "SBBK tidak ditemukan" });
    }

    res.json(data);
  } catch (err) {
    console.error("[sbbkController.getSBBKById]", err);
    next(err);
  }
};

// ============================================================
// POST: Buat draft SBBK (Mendukung Revisi untuk Permintaan 'selesai')
// ============================================================
exports.createSBBK = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { permintaanId, tanggal, items } = req.body;

    if (!permintaanId || !tanggal || !items || items.length === 0) {
      await t.rollback();
      return res.status(400).json({
        message: "permintaanId, tanggal, dan minimal 1 item wajib diisi",
      });
    }

    // REVISI: Cek apakah masih ada draft untuk permintaan ini
    const existingDraft = await SBBK.findOne({
      where: { permintaanId, status: "draft" },
      transaction: t,
    });

    if (existingDraft) {
      await t.rollback();
      return res.status(409).json({
        message: `Permintaan ini masih memiliki draft SBBK (${existingDraft.nomor}). Selesaikan atau hapus draft tersebut terlebih dahulu.`,
      });
    }

    // Validasi alokasi (termasuk cek ketersediaan stok batch)
    const permintaan = await validateAlokasi(permintaanId, items, t);

    // Generate nomor
    const nomor = await generateNomorSBBK(t);

    // Buat SBBK
    const sbbk = await SBBK.create(
      {
        nomor,
        tanggal,
        ifk: permintaan.kabKota,
        permintaanId,
        status: "draft",
        cetakUlangKe: 0,
        userId: req.user.id,
      },
      { transaction: t },
    );

    // Buat items
    const itemsData = items.map((item) => ({
      sbbkId: sbbk.id,
      batchId: item.batchId,
      obatId: item.obatId,
      jumlah: item.jumlah,
    }));
    await SBBKItem.bulkCreate(itemsData, { transaction: t });

    // Update status permintaan → diproses (jika sebelumnya pending atau selesai)
    await Permintaan.update(
      { status: "diproses" },
      { where: { id: permintaanId }, transaction: t },
    );

    await t.commit();

    // Ambil ulang dengan relasi
    const result = await SBBK.findByPk(sbbk.id, {
      include: [
        {
          model: SBBKItem,
          as: "items",
          include: [
            { model: Obat, as: "obat" },
            { model: BatchObat, as: "batch" },
          ],
        },
        { model: Permintaan, as: "permintaan" },
      ],
    });

    res
      .status(201)
      .json({ message: "Draft SBBK berhasil dibuat", data: result });
  } catch (err) {
    await t.rollback();
    console.error("[sbbkController.createSBBK]", err);
    if (err.status) {
      return res.status(err.status).json({ message: err.message });
    }
    next(err);
  }
};

// ============================================================
// PUT: Update draft SBBK
// ============================================================
exports.updateSBBK = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;
    const { tanggal, items } = req.body;

    const sbbk = await SBBK.findByPk(id, { transaction: t });
    if (!sbbk) {
      await t.rollback();
      return res.status(404).json({ message: "SBBK tidak ditemukan" });
    }

    if (sbbk.status !== "draft") {
      await t.rollback();
      return res
        .status(400)
        .json({ message: "Hanya SBBK berstatus draft yang bisa diedit" });
    }

    if (!items || items.length === 0) {
      await t.rollback();
      return res.status(400).json({ message: "Minimal 1 item wajib diisi" });
    }

    // Validasi alokasi
    await validateAlokasi(sbbk.permintaanId, items, t);

    // Update header
    await sbbk.update({ tanggal: tanggal || sbbk.tanggal }, { transaction: t });

    // Hapus items lama, buat baru
    await SBBKItem.destroy({ where: { sbbkId: sbbk.id }, transaction: t });
    const itemsData = items.map((item) => ({
      sbbkId: sbbk.id,
      batchId: item.batchId,
      obatId: item.obatId,
      jumlah: item.jumlah,
    }));
    await SBBKItem.bulkCreate(itemsData, { transaction: t });

    await t.commit();

    const result = await SBBK.findByPk(sbbk.id, {
      include: [
        {
          model: SBBKItem,
          as: "items",
          include: [
            { model: Obat, as: "obat" },
            { model: BatchObat, as: "batch" },
          ],
        },
        {
          model: Permintaan,
          as: "permintaan",
          include: [
            {
              model: PermintaanItem,
              as: "items",
              include: [{ model: Obat, as: "obat" }],
            },
          ],
        },
      ],
    });

    res.json({ message: "Draft SBBK berhasil diperbarui", data: result });
  } catch (err) {
    await t.rollback();
    console.error("[sbbkController.updateSBBK]", err);
    if (err.status) {
      return res.status(err.status).json({ message: err.message });
    }
    next(err);
  }
};

// ============================================================
// DELETE: Hapus draft SBBK
// ============================================================
exports.deleteSBBK = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;

    const sbbk = await SBBK.findByPk(id, { transaction: t });
    if (!sbbk) {
      await t.rollback();
      return res.status(404).json({ message: "SBBK tidak ditemukan" });
    }

    if (sbbk.status !== "draft") {
      await t.rollback();
      return res
        .status(400)
        .json({ message: "Hanya SBBK berstatus draft yang bisa dihapus" });
    }

    const permintaanId = sbbk.permintaanId;

    await SBBK.destroy({ where: { id }, transaction: t });

    // Cek apakah ada SBBK terbit sebelumnya untuk permintaan ini
    const sbbkTerbit = await SBBK.findOne({
      where: { permintaanId, status: "terbit" },
      transaction: t,
    });

    // Jika tidak ada SBBK terbit sebelumnya, kembalikan status ke pending
    // Jika sudah pernah terbit (kasus revisi), kembalikan ke selesai
    const statusBaru = sbbkTerbit ? "selesai" : "pending";
    await Permintaan.update(
      { status: statusBaru },
      { where: { id: permintaanId }, transaction: t },
    );

    await t.commit();

    res.json({ message: "Draft SBBK berhasil dihapus." });
  } catch (err) {
    await t.rollback();
    console.error("[sbbkController.deleteSBBK]", err);
    next(err);
  }
};

// ============================================================
// POST: Terbitkan SBBK (Potong Stok & Catat Transaksi)
// ============================================================
exports.terbitkanSBBK = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { id } = req.params;

    const sbbk = await SBBK.findByPk(id, {
      include: [{ model: SBBKItem, as: "items" }],
      transaction: t,
    });

    if (!sbbk) {
      await t.rollback();
      return res.status(404).json({ message: "SBBK tidak ditemukan" });
    }

    if (sbbk.status !== "draft") {
      await t.rollback();
      return res
        .status(400)
        .json({ message: "Hanya SBBK berstatus draft yang dapat diterbitkan" });
    }

    if (!sbbk.items || sbbk.items.length === 0) {
      await t.rollback();
      return res.status(400).json({ message: "SBBK tidak memiliki item" });
    }

    // Proses setiap item
    for (const item of sbbk.items) {
      // Lock baris batch
      const batch = await BatchObat.findByPk(item.batchId, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!batch) {
        throw {
          status: 404,
          message: `Batch dengan ID ${item.batchId} tidak ditemukan`,
        };
      }
      if (batch.status === "expired") {
        throw {
          status: 400,
          message: `Batch ${batch.noBatch} sudah kedaluwarsa`,
        };
      }
      if (batch.stok < item.jumlah) {
        throw {
          status: 400,
          message: `Stok tidak mencukupi untuk batch ${batch.noBatch}. Tersedia ${batch.stok}, dibutuhkan ${item.jumlah}.`,
        };
      }

      // Potong stok
      await batch.decrement("stok", { by: item.jumlah, transaction: t });

      // Catat ke jurnal Transaksi
      await Transaksi.create(
        {
          tanggal: sbbk.tanggal,
          jenis: "SBBK",
          referensi: sbbk.nomor,
          obatId: item.obatId,
          batchId: item.batchId,
          masuk: 0,
          keluar: item.jumlah,
          keterangan: `Distribusi ke ${sbbk.ifk}`,
          userId: req.user.id,
        },
        { transaction: t },
      );
    }

    // Update status SBBK menjadi terbit
    await sbbk.update({ status: "terbit" }, { transaction: t });

    // Update status Permintaan menjadi selesai
    await Permintaan.update(
      { status: "selesai" },
      { where: { id: sbbk.permintaanId }, transaction: t },
    );

    await t.commit();
    res.json({
      message:
        "SBBK berhasil diterbitkan. Stok telah dipotong dan transaksi tercatat.",
    });
  } catch (err) {
    await t.rollback();
    console.error("[sbbkController.terbitkanSBBK]", err);
    if (err.status) {
      return res.status(err.status).json({ message: err.message });
    }
    next(err);
  }
};

// ============================================================
// POST: Catat Cetak Ulang SBBK
// ============================================================
exports.catatCetakUlang = async (req, res, next) => {
  try {
    const { id } = req.params;
    const sbbk = await SBBK.findByPk(id);

    if (!sbbk) {
      return res.status(404).json({ message: "SBBK tidak ditemukan" });
    }

    if (sbbk.status !== "terbit") {
      return res
        .status(400)
        .json({ message: "Hanya SBBK terbit yang bisa dicetak ulang" });
    }

    // Naikkan counter
    await sbbk.increment("cetakUlangKe", { by: 1 });

    res.json({
      message: "Aksi cetak ulang dicatat",
      cetakUlangKe: sbbk.cetakUlangKe,
    });
  } catch (err) {
    console.error("[sbbkController.catatCetakUlang]", err);
    next(err);
  }
};
