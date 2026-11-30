require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { User } = require("./models"); // Panggil model User

const app = express();

// Import Routes
const obatRoutes = require("./routes/obatRoutes");
const referensiRoutes = require("./routes/referensiRoutes");
const requestLogger = require("./middlewares/requestLogger");
const errorMiddleware = require("./middlewares/errorMiddleware");
const permintaanRoutes = require("./routes/permintaanRoutes");
const sbbkRoutes = require("./routes/sbbkRoutes");
const batchRoutes = require("./routes/batchRoutes");
const penerimaanRoutes = require("./routes/penerimaanRoutes");
const penyesuaianRoutes = require("./routes/penyesuaianRoutes");
const transaksiRoutes = require("./routes/transaksiRoutes");
const userRoutes = require("./routes/userRoutes");

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(requestLogger);

// Daftar Routes
app.use("/api/obat", obatRoutes);
app.use("/api/referensi", referensiRoutes);
app.use("/api/permintaan", permintaanRoutes);
app.use("/api/sbbk", sbbkRoutes);
app.use("/api/batch", batchRoutes);
app.use("/api/penerimaan", penerimaanRoutes);
app.use("/api/penyesuaian", penyesuaianRoutes);
app.use("/api/transaksi", transaksiRoutes);
app.use("/api/users", userRoutes);

// Endpoint Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "Backend Inventori Obat berjalan!" });
});

// Endpoint Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    // 1. Cari user
    const user = await User.findOne({ where: { username } });
    if (!user) {
      return res.status(401).json({ message: "Username atau password salah" });
    }

    // 2. Cek status
    if (user.status === "Nonaktif") {
      return res.status(403).json({ message: "Akun Anda nonaktif" });
    }

    // 3. Cek password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Username atau password salah" });
    }

    // 4. Buat Token JWT
    const token = jwt.sign(
      { id: user.id, role: user.role, kabKota: user.kabKota },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN },
    );

    // 5. Kirim respon (tanpa password)
    res.json({
      message: "Login berhasil",
      token,
      user: {
        id: user.id,
        nama: user.nama,
        username: user.username,
        role: user.role,
        kabKota: user.kabKota,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
});

app.use(errorMiddleware);

// Jalankan Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀 Server berjalan di http://localhost:${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || "development"}`);
  console.log(`   Database   : ${process.env.DB_NAME}\n`);
});
