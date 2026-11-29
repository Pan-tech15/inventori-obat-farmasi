"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class PenyesuaianItem extends Model {
    static associate(models) {
      PenyesuaianItem.belongsTo(models.Penyesuaian, {
        foreignKey: "penyesuaianId",
      });
      PenyesuaianItem.belongsTo(models.BatchObat, {
        foreignKey: "batchId",
        as: "batch",
      });
    }
  }

  PenyesuaianItem.init(
    {
      penyesuaianId: DataTypes.INTEGER,
      batchId: DataTypes.INTEGER,
      stokSistem: DataTypes.INTEGER,
      stokFisik: DataTypes.INTEGER,
      selisih: DataTypes.INTEGER,
      kategoriAlasan: DataTypes.STRING,
      alasan: DataTypes.STRING,
    },
    {
      sequelize,
      modelName: "PenyesuaianItem",
      tableName: "PenyesuaianItems",
    },
  );

  return PenyesuaianItem;
};
