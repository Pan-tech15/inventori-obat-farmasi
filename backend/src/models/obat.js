"use strict";
const { Model } = require("sequelize");
module.exports = (sequelize, DataTypes) => {
  class Obat extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      Obat.hasMany(models.PermintaanItem, { foreignKey: "obatId" });
    }
  }
  Obat.init(
    {
      kode: DataTypes.STRING,
      nama: DataTypes.STRING,
      zatAktif: DataTypes.STRING,
      satuan: DataTypes.STRING,
      jenis: DataTypes.STRING,
      program: DataTypes.STRING,
      stokMin: DataTypes.INTEGER,
      status: DataTypes.STRING,
    },
    {
      sequelize,
      modelName: "Obat",
    },
  );
  return Obat;
};
