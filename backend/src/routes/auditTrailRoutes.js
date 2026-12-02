const express = require("express");
const router = express.Router();
const auditTrailController = require("../controllers/auditTrailController");
const auth = require("../middlewares/authMiddleware");
const role = require("../middlewares/roleMiddleware");

router.use(auth, role("Admin"));

router.get("/", auditTrailController.getAllLogs);
router.get("/login-history", auditTrailController.getLoginHistory);
router.post("/", auditTrailController.logAdminAction);

module.exports = router;