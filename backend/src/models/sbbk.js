"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class SBBK extends Model {
    static associate(models) {
      SBBK.belongsTo(models.Permintaan, {
        foreignKey: "permintaanId",
        as: "permintaan",
      });
      SBBK.belongsTo(models.User, { foreignKey: "userId", as: "pembuat" });
      SBBK.hasMany(models.SBBKItem, {
        foreignKey: "sbbkId",
        as: "items",
        onDelete: "CASCADE",
      });
    }
  }

  SBBK.init(
    {
      nomor: DataTypes.STRING,
      tanggal: DataTypes.DATEONLY,
      ifk: DataTypes.STRING,
      permintaanId: DataTypes.INTEGER,
      status: DataTypes.STRING,
      cetakUlangKe: DataTypes.INTEGER,
      userId: DataTypes.INTEGER,
    },
    {
      sequelize,
      modelName: "SBBK",
      tableName: "SBBKs",
    },
  );

  return SBBK;
};
