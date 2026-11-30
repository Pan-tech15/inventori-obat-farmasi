const express = require("express");
const router = express.Router();
const controller = require("../controllers/transaksiController");
const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

router.get("/", auth, role("Admin", "Operator"), controller.getAllTransaksi);

module.exports = router;
