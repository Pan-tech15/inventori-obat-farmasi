"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class SBBKItem extends Model {
    static associate(models) {
      SBBKItem.belongsTo(models.SBBK, { foreignKey: "sbbkId" });
      SBBKItem.belongsTo(models.BatchObat, {
        foreignKey: "batchId",
        as: "batch",
      });
      SBBKItem.belongsTo(models.Obat, { foreignKey: "obatId", as: "obat" });
    }
  }

  SBBKItem.init(
    {
      sbbkId: DataTypes.INTEGER,
      batchId: DataTypes.INTEGER,
      obatId: DataTypes.INTEGER,
      jumlah: DataTypes.INTEGER,
    },
    {
      sequelize,
      modelName: "SBBKItem",
      tableName: "SBBKItems",
    },
  );

  return SBBKItem;
};
