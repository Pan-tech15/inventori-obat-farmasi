module.exports = {
  up: async (queryInterface, Sequelize) => {
    // 1. Seed Referensi (IFK, Pabrik, Sumber Anggaran)
    await queryInterface.bulkInsert("Referensis", [
      {
        tipe: "ifk",
        nama: "IFK Kota Manado",
        keterangan: "Manado",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        tipe: "ifk",
        nama: "IFK Kab. Minahasa",
        keterangan: "Minahasa",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        tipe: "pabrik",
        nama: "Kimia Farma",
        keterangan: "Jakarta",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        tipe: "pabrik",
        nama: "Kalbe Farma",
        keterangan: "Jakarta",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        tipe: "sumberAnggaran",
        nama: "APBD Provinsi",
        keterangan: "2026",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        tipe: "sumberAnggaran",
        nama: "APBN Kemenkes",
        keterangan: "2026",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    // 2. Seed Obat
    await queryInterface.bulkInsert("Obats", [
      {
        kode: "OBT-001",
        nama: "Parasetamol 500mg",
        zatAktif: "Parasetamol",
        satuan: "Tablet",
        jenis: "Buffer",
        program: "Umum",
        stokMin: 1000,
        status: "Aktif",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        kode: "OBT-002",
        nama: "Amoksisilin 500mg",
        zatAktif: "Amoksisilin",
        satuan: "Kapsul",
        jenis: "Buffer",
        program: "Umum",
        stokMin: 800,
        status: "Aktif",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        kode: "OBT-004",
        nama: "Rifampisin 450mg",
        zatAktif: "Rifampisin",
        satuan: "Tablet",
        jenis: "Program",
        program: "TBC",
        stokMin: 300,
        status: "Aktif",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.bulkDelete("Referensis", null, {});
    await queryInterface.bulkDelete("Obats", null, {});
  },
};
