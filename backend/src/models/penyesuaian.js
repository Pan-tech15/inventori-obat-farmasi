"use strict";
const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  class Penyesuaian extends Model {
    static associate(models) {
      Penyesuaian.belongsTo(models.User, {
        foreignKey: "userId",
        as: "petugas",
      });
      Penyesuaian.hasMany(models.PenyesuaianItem, {
        foreignKey: "penyesuaianId",
        as: "items",
        onDelete: "CASCADE",
      });
    }
  }

  Penyesuaian.init(
    {
      nomor: DataTypes.STRING,
      tipe: DataTypes.STRING, // 'opname' | 'manual'
      tanggal: DataTypes.DATEONLY,
      catatan: DataTypes.STRING,
      userId: DataTypes.INTEGER,
    },
    {
      sequelize,
      modelName: "Penyesuaian",
    },
  );

  return Penyesuaian;
};
