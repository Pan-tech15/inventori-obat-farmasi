const bcrypt = require("bcrypt");

module.exports = {
  up: async (queryInterface, Sequelize) => {
    const hashedPassword = await bcrypt.hash("password123", 10);
    return queryInterface.bulkInsert("Users", [
      {
        nama: "Vanesh Mukuan",
        username: "vanesh",
        email: "vanesh@dinkes.go.id",
        password: hashedPassword,
        role: "Admin",
        status: "Aktif",
        kabKota: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
  },
  down: async (queryInterface, Sequelize) => {
    return queryInterface.bulkDelete("Users", null, {});
  },
};
