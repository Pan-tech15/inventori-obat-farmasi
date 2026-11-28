"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("PermintaanItems", {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      permintaanId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "Permintaans", key: "id" },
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
      jumlahDiminta: {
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
    await queryInterface.dropTable("PermintaanItems");
  },
};
