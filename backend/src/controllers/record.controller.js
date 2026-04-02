const Transaction = require("../models/Transaction");
const { CATEGORIES } = require("../config/constants");

// POST /api/records — Create a record (Admin only)
const createRecord = async (req, res, next) => {
  try {
    const record = await Transaction.create({
      ...req.body,
      date: new Date(req.body.date),
      createdBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: "Record created successfully.",
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/records — List records with filters (Analyst, Admin)
const getRecords = async (req, res, next) => {
  try {
    const {
      type,
      category,
      startDate,
      endDate,
      search,
      page = 1,
      limit = 20,
      sort = "-date",
    } = req.query;

    // Build filter object
    const filter = {};
    if (type) filter.type = type;
    if (category) filter.category = category;
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }
    if (search) {
      filter.description = { $regex: search, $options: "i" };
    }

    const pageNum = parseInt(page);
    const limitNum = Math.min(parseInt(limit), 100); // Max 100 per page
    const skip = (pageNum - 1) * limitNum;

    // Convert sort string like "-date" to { date: -1 }
    const sortField = sort.startsWith("-") ? sort.slice(1) : sort;
    const sortOrder = sort.startsWith("-") ? -1 : 1;

    const [records, total] = await Promise.all([
      Transaction.find(filter)
        .populate("createdBy", "name email")
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limitNum),
      Transaction.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: records,
      meta: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/records/:id — Get single record (Analyst, Admin)
const getRecordById = async (req, res, next) => {
  try {
    const record = await Transaction.findById(req.params.id).populate(
      "createdBy",
      "name email"
    );
    if (!record) {
      return res
        .status(404)
        .json({ success: false, message: "Record not found." });
    }
    res.json({ success: true, data: record });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/records/:id — Update record (Admin only)
const updateRecord = async (req, res, next) => {
  try {
    const record = await Transaction.findById(req.params.id);
    if (!record) {
      return res
        .status(404)
        .json({ success: false, message: "Record not found." });
    }

    // If type is being changed, validate category against new type
    const newType = req.body.type || record.type;
    const newCategory = req.body.category || record.category;
    if (!CATEGORIES[newType].includes(newCategory)) {
      return res.status(400).json({
        success: false,
        message: "Category does not match the transaction type.",
      });
    }

    // Update fields
    Object.assign(record, req.body);
    if (req.body.date) record.date = new Date(req.body.date);
    await record.save();

    res.json({
      success: true,
      message: "Record updated successfully.",
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/records/:id — Delete record (Admin only)
const deleteRecord = async (req, res, next) => {
  try {
    const record = await Transaction.findByIdAndDelete(req.params.id);
    if (!record) {
      return res
        .status(404)
        .json({ success: false, message: "Record not found." });
    }
    res.json({ success: true, message: "Record deleted successfully." });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRecord,
  getRecords,
  getRecordById,
  updateRecord,
  deleteRecord,
};
