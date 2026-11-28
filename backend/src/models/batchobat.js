"use strict";
const { Model } = require("sequelize");
module.exports = (sequelize, DataTypes) => {
  class BatchObat extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      BatchObat.belongsTo(models.Obat, { foreignKey: "obatId", as: "obat" });
      BatchObat.hasMany(models.SBBKItem, { foreignKey: "batchId" });
    }
  }
  BatchObat.init(
    {
      obatId: DataTypes.INTEGER,
      noBatch: DataTypes.STRING,
      expiry: DataTypes.DATEONLY,
      stok: DataTypes.INTEGER,
      hargaSatuan: DataTypes.DECIMAL,
      pabrik: DataTypes.STRING,
      sumberAnggaran: DataTypes.STRING,
      status: DataTypes.STRING,
    },
    {
      sequelize,
      modelName: "BatchObat",
    },
  );
  return BatchObat;
};
