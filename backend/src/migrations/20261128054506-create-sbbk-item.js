"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("SBBKItems", {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      sbbkId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "SBBKs", key: "id" },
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
      obatId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "Obats", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      jumlah: {
        type: Sequelize.INTEGER,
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
    await queryInterface.dropTable("SBBKItems");
  },
};
