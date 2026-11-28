const express = require("express");
const router = express.Router();
const controller = require("../controllers/batchController");
const auth = require("../middlewares/authMiddleware");

router.get("/", auth, controller.getAllBatch);

module.exports = router;
