const express = require("express");
const router = express.Router();
const controller = require("../controllers/penerimaanController");
const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

router.get("/", auth, role("Admin", "Operator"), controller.getAllPenerimaan);
router.get(
  "/:id",
  auth,
  role("Admin", "Operator"),
  controller.getPenerimaanById,
);
router.post("/", auth, role("Operator"), controller.createPenerimaan);
router.post(
  "/:id/resolve",
  auth,
  role("Operator"),
  controller.resolvePenerimaan,
);

module.exports = router;
