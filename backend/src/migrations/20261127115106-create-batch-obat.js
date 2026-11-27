'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('BatchObats', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },
      obatId: {
        type: Sequelize.INTEGER
      },
      noBatch: {
        type: Sequelize.STRING
      },
      expiry: {
        type: Sequelize.DATEONLY
      },
      stok: {
        type: Sequelize.INTEGER
      },
      hargaSatuan: {
        type: Sequelize.DECIMAL
      },
      pabrik: {
        type: Sequelize.STRING
      },
      sumberAnggaran: {
        type: Sequelize.STRING
      },
      status: {
        type: Sequelize.STRING
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE
      }
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('BatchObats');
  }
};