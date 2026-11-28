"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Hapus constraint unique pada kolom permintaanId
    await queryInterface.removeConstraint("SBBKs", "SBBKs_permintaanId_key");
    // Jika nama constraint berbeda, cek di HeidiSQL (biasanya SBBKs_permintaanId_key)
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.addConstraint("SBBKs", {
      fields: ["permintaanId"],
      type: "unique",
      name: "SBBKs_permintaanId_key",
    });
  },
};
