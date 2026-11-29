"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class PenerimaanItem extends Model {
    static associate(models) {
      PenerimaanItem.belongsTo(models.Penerimaan, {
        foreignKey: "penerimaanId",
      });
      PenerimaanItem.belongsTo(models.Obat, {
        foreignKey: "obatId",
        as: "obat",
      });
    }
  }

  PenerimaanItem.init(
    {
      penerimaanId: DataTypes.INTEGER,
      obatId: DataTypes.INTEGER,
      noBatch: DataTypes.STRING,
      expiry: DataTypes.DATEONLY,
      jumlahDokumen: DataTypes.INTEGER,
      jumlahDiterima: DataTypes.INTEGER,
      hargaSatuan: DataTypes.DECIMAL,
      pabrik: DataTypes.STRING,
      jumlahFinalMasuk: DataTypes.INTEGER,
    },
    {
      sequelize,
      modelName: "PenerimaanItem",
      tableName: "PenerimaanItems",
    },
  );

  return PenerimaanItem;
};
