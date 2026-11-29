"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("PenerimaanItems", {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      penerimaanId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "Penerimaans", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      obatId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "Obats", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      noBatch: {
        type: Sequelize.STRING,
      },
      expiry: {
        type: Sequelize.DATEONLY,
      },
      jumlahDokumen: {
        type: Sequelize.INTEGER,
      },
      jumlahDiterima: {
        type: Sequelize.INTEGER,
      },
      hargaSatuan: {
        type: Sequelize.DECIMAL,
      },
      pabrik: {
        type: Sequelize.STRING,
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
      },
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("PenerimaanItems");
  },
};
