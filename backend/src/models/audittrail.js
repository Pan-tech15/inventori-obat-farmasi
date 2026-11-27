'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class AuditTrail extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  AuditTrail.init({
    userId: DataTypes.INTEGER,
    modul: DataTypes.STRING,
    aksi: DataTypes.STRING,
    entitas: DataTypes.STRING,
    alasan: DataTypes.STRING
  }, {
    sequelize,
    modelName: 'AuditTrail',
  });
  return AuditTrail;
};