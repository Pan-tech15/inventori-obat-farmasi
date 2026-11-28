const { BatchObat, Obat } = require("../models");
const { getExpiryInfo } = require("../utils/expiry");

exports.getAllBatch = async (req, res, next) => {
  try {
    const { obatId, status } = req.query;
    const where = {};
    if (obatId) where.obatId = obatId;
    if (status) where.status = status;

    const data = await BatchObat.findAll({
      where,
      include: [
        {
          model: Obat,
          as: "obat",
          attributes: ["id", "kode", "nama", "satuan", "jenis", "program"],
        },
      ],
      order: [["expiry", "ASC"]],
    });

    // Tambahkan info expiry (hitung di sisi server)
    const enriched = data.map((b) => ({
      ...b.toJSON(),
      expiryInfo: getExpiryInfo(b),
    }));

    res.json(enriched);
  } catch (err) {
    console.error("[batchController.getAllBatch]", err);
    next(err);
  }
};
