"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("Transaksis", {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      tanggal: {
        type: Sequelize.DATEONLY,
      },
      jenis: {
        type: Sequelize.STRING,
      },
      referensi: {
        type: Sequelize.STRING,
      },
      obatId: {
        type: Sequelize.INTEGER,
      },
      batchId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "BatchObats", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      masuk: {
        type: Sequelize.INTEGER,
      },
      keluar: {
        type: Sequelize.INTEGER,
      },
      keterangan: {
        type: Sequelize.STRING,
      },
      userId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "Users", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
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
    await queryInterface.dropTable("Transaksis");
  },
};
