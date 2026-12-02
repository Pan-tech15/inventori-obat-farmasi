"use strict";
const { Model } = require("sequelize");
module.exports = (sequelize, DataTypes) => {
  class AuditTrail extends Model {
    static associate(models) {
      AuditTrail.belongsTo(models.User, {
        foreignKey: "userId",
        as: "user",
      });
    }
  }
  AuditTrail.init(
    {
      userId: DataTypes.INTEGER,
      modul: DataTypes.STRING,
      aksi: DataTypes.STRING,
      entitas: DataTypes.STRING,
      alasan: DataTypes.STRING,
    },
    {
      sequelize,
      modelName: "AuditTrail",
    },
  );
  return AuditTrail;
};