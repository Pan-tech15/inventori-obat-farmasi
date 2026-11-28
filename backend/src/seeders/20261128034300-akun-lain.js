const bcrypt = require("bcrypt");

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const pwd = await bcrypt.hash("password123", 10);
    await queryInterface.bulkInsert("Users", [
      {
        nama: "Marsela Lumenta",
        username: "marsela",
        email: "marsela@dinkes.go.id",
        password: pwd,
        role: "Operator",
        status: "Aktif",
        kabKota: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        nama: "Staf IFK Manado",
        username: "ifk.manado",
        email: "ifk.manado@dinkes.go.id",
        password: pwd,
        role: "Kab/Kota",
        status: "Aktif",
        kabKota: "IFK Kota Manado",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
  },
  down: async (queryInterface) => {
    await queryInterface.bulkDelete("Users", {
      username: ["marsela", "ifk.manado"],
    });
  },
};
