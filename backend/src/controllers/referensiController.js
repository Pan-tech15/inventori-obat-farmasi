const { Referensi } = require("../models");

exports.getReferensiByTipe = async (req, res) => {
  try {
    const { tipe } = req.params;
    const data = await Referensi.findAll({ where: { tipe } });
    res.json(data);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
