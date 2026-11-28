"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class PermintaanItem extends Model {
    static associate(models) {
      PermintaanItem.belongsTo(models.Permintaan, {
        foreignKey: "permintaanId",
      });
      PermintaanItem.belongsTo(models.Obat, {
        foreignKey: "obatId",
        as: "obat",
      });
    }
  }

  PermintaanItem.init(
    {
      permintaanId: DataTypes.INTEGER,
      obatId: DataTypes.INTEGER,
      jumlahDiminta: DataTypes.INTEGER,
    },
    {
      sequelize,
      modelName: "PermintaanItem",
      tableName: "PermintaanItems",
    },
  );

  return PermintaanItem;
};
