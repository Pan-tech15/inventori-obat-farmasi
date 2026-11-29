"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Penerimaan extends Model {
    static associate(models) {
      Penerimaan.belongsTo(models.User, {
        foreignKey: "userId",
        as: "petugas",
      });
      Penerimaan.hasMany(models.PenerimaanItem, {
        foreignKey: "penerimaanId",
        as: "items",
        onDelete: "CASCADE",
      });
    }
  }

  Penerimaan.init(
    {
      noSPB: DataTypes.STRING,
      noSBBK: DataTypes.STRING,
      tanggal: DataTypes.DATEONLY,
      asal: DataTypes.STRING,
      sumberAnggaran: DataTypes.STRING,
      status: DataTypes.STRING,
      catatan: DataTypes.STRING,
      userId: DataTypes.INTEGER,
      tindakanResolusi: DataTypes.STRING,
      catatanResolusi: DataTypes.STRING,
    },
    {
      sequelize,
      modelName: "Penerimaan",
    },
  );

  return Penerimaan;
};
