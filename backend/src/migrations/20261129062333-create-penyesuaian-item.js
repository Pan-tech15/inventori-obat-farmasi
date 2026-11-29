"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("PenyesuaianItems", {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      penyesuaianId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "Penyesuaians", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      batchId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "BatchObats", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      stokSistem: {
        type: Sequelize.INTEGER,
      },
      stokFisik: {
        type: Sequelize.INTEGER,
      },
      selisih: {
        type: Sequelize.INTEGER,
      },
      kategoriAlasan: {
        type: Sequelize.STRING,
      },
      alasan: {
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
    await queryInterface.dropTable("PenyesuaianItems");
  },
};
