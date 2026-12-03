const { Transaksi, Obat, BatchObat, User } = require("../models");
const { Op } = require("sequelize");

exports.getAllTransaksi = async (req, res, next) => {
  try {
    const { batchId, jenis, startDate, endDate } = req.query;

    const where = {};
    if (batchId) where.batchId = batchId;
    if (jenis) where.jenis = jenis;

    // Filter tanggal (opsional)
    if (startDate && endDate) {
      where.tanggal = { [Op.between]: [startDate, endDate] };
    }

    const data = await Transaksi.findAll({
      where,
      include: [
        {
          model: Obat,
          as: "obat",
          attributes: ["id", "kode", "nama", "satuan", "jenis", "program"],
        },
        {
          model: BatchObat,
          as: "batch",
          attributes: ["id", "noBatch", "expiry", "stok"],
        },
        { model: User, as: "petugas", attributes: ["id", "nama"] },
      ],
      order: [
        ["tanggal", "ASC"],
        ["id", "ASC"],
      ], // Urut kronologis (penting untuk saldo berjalan)
    });

    res.json(data);
  } catch (err) {
    console.error("[transaksiController.getAllTransaksi]", err);
    next(err);
  }
};
