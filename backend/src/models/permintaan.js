"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Permintaan extends Model {
    static associate(models) {
      Permintaan.belongsTo(models.User, {
        foreignKey: "userId",
        as: "pembuat",
      });
      Permintaan.hasMany(models.PermintaanItem, {
        foreignKey: "permintaanId",
        as: "items",
        onDelete: "CASCADE",
      });
      Permintaan.hasMany(models.SBBK, {
        foreignKey: "permintaanId",
        as: "sbbkList",
      });
    }
  }

  Permintaan.init(
    {
      nomorSurat: DataTypes.STRING,
      tanggal: DataTypes.DATEONLY,
      kabKota: DataTypes.STRING,
      status: DataTypes.STRING,
      catatan: DataTypes.STRING,
      userId: DataTypes.INTEGER,
    },
    {
      sequelize,
      modelName: "Permintaan",
    },
  );

  return Permintaan;
};
