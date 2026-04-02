const express = require("express");
const router = express.Router();
const {
  createRecord,
  getRecords,
  getRecordById,
  updateRecord,
  deleteRecord,
} = require("../controllers/record.controller");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const {
  createRecordSchema,
  updateRecordSchema,
} = require("../validators/record.validator");

// All record routes need authentication
router.use(authenticate);

// Analyst + Admin can read
router.get("/", authorize("analyst", "admin"), getRecords);
router.get("/:id", authorize("analyst", "admin"), getRecordById);

// Only Admin can create, update, delete
router.post("/", authorize("admin"), validate(createRecordSchema), createRecord);
router.patch("/:id", authorize("admin"), validate(updateRecordSchema), updateRecord);
router.delete("/:id", authorize("admin"), deleteRecord);

module.exports = router;
