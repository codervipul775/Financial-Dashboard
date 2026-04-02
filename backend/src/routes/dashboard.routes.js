const express = require("express");
const router = express.Router();
const {
  getSummary,
  getCategoryBreakdown,
  getTrends,
  getRecentActivity,
} = require("../controllers/dashboard.controller");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");

// All dashboard routes require authentication
router.use(authenticate);

// All roles can view summary and category breakdown
router.get("/summary", getSummary);
router.get("/category-breakdown", getCategoryBreakdown);

// Only Analyst + Admin can view trends and recent activity
router.get("/trends", authorize("analyst", "admin"), getTrends);
router.get("/recent", authorize("analyst", "admin"), getRecentActivity);

module.exports = router;
