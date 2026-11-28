"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Transaksi extends Model {
    static associate(models) {
      Transaksi.belongsTo(models.Obat, { foreignKey: "obatId", as: "obat" });
      Transaksi.belongsTo(models.BatchObat, {
        foreignKey: "batchId",
        as: "batch",
      });
      Transaksi.belongsTo(models.User, { foreignKey: "userId", as: "petugas" });
    }
  }

  Transaksi.init(
    {
      tanggal: DataTypes.DATEONLY,
      jenis: DataTypes.STRING,
      referensi: DataTypes.STRING,
      obatId: DataTypes.INTEGER,
      batchId: DataTypes.INTEGER,
      masuk: DataTypes.INTEGER,
      keluar: DataTypes.INTEGER,
      keterangan: DataTypes.STRING,
      userId: DataTypes.INTEGER,
    },
    {
      sequelize,
      modelName: "Transaksi",
      tableName: "Transaksis",
    },
  );

  return Transaksi;
};
