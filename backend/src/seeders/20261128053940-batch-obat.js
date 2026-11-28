module.exports = {
  up: async (queryInterface, Sequelize) => {
    const now = new Date();

    // Cari obatId dari kode
    const obats = await queryInterface.sequelize.query(
      'SELECT id, kode FROM "Obats"',
      { type: queryInterface.sequelize.QueryTypes.SELECT },
    );
    const map = (kode) => obats.find((o) => o.kode === kode)?.id;

    await queryInterface.bulkInsert("BatchObats", [
      // Parasetamol (OBT-001) - 2 batch, stok besar
      {
        obatId: map("OBT-001"),
        noBatch: "B240101",
        expiry: "2027-03-15",
        stok: 5000,
        hargaSatuan: 250,
        pabrik: "Kimia Farma",
        sumberAnggaran: "APBD Provinsi",
        status: "normal",
        createdAt: now,
        updatedAt: now,
      },
      {
        obatId: map("OBT-001"),
        noBatch: "B240205",
        expiry: "2026-12-20",
        stok: 2000,
        hargaSatuan: 250,
        pabrik: "Kimia Farma",
        sumberAnggaran: "APBD Provinsi",
        status: "normal",
        createdAt: now,
        updatedAt: now,
      },

      // Amoksisilin (OBT-002) - 2 batch
      {
        obatId: map("OBT-002"),
        noBatch: "B240150",
        expiry: "2027-06-30",
        stok: 3000,
        hargaSatuan: 500,
        pabrik: "Kalbe Farma",
        sumberAnggaran: "APBD Provinsi",
        status: "normal",
        createdAt: now,
        updatedAt: now,
      },
      {
        obatId: map("OBT-002"),
        noBatch: "B240310",
        expiry: "2026-11-15",
        stok: 800,
        hargaSatuan: 500,
        pabrik: "Kalbe Farma",
        sumberAnggaran: "APBD Provinsi",
        status: "normal",
        createdAt: now,
        updatedAt: now,
      },

      // Rifampisin (OBT-004) - 1 batch
      {
        obatId: map("OBT-004"),
        noBatch: "B240401",
        expiry: "2027-01-05",
        stok: 600,
        hargaSatuan: 1200,
        pabrik: "Sanbe Farma",
        sumberAnggaran: "APBN Kemenkes",
        status: "normal",
        createdAt: now,
        updatedAt: now,
      },
    ]);
  },

  down: async (queryInterface) => {
    await queryInterface.bulkDelete("BatchObats", null, {});
  },
};
