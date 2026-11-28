const { Obat } = require("../models");

exports.getAllObat = async (req, res) => {
  try {
    const obat = await Obat.findAll({ order: [["createdAt", "DESC"]] });
    res.json(obat);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.createObat = async (req, res) => {
  try {
    const obat = await Obat.create(req.body);
    res.status(201).json({ message: "Obat berhasil ditambahkan", data: obat });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};
