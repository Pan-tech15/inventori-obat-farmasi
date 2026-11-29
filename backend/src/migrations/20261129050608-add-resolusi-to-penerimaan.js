"use strict";
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn("Penerimaans", "tindakanResolusi", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("Penerimaans", "catatanResolusi", {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn("PenerimaanItems", "jumlahFinalMasuk", {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
  },
  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn("Penerimaans", "tindakanResolusi");
    await queryInterface.removeColumn("Penerimaans", "catatanResolusi");
    await queryInterface.removeColumn("PenerimaanItems", "jumlahFinalMasuk");
  },
};
