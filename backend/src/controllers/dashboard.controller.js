const Transaction = require("../models/Transaction");

// GET /api/dashboard/summary — Total income, expenses, net balance
const getSummary = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;

    // Build date filter
    const match = {};
    if (startDate || endDate) {
      match.date = {};
      if (startDate) match.date.$gte = new Date(startDate);
      if (endDate) match.date.$lte = new Date(endDate);
    }

    const result = await Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalIncome: {
            $sum: { $cond: [{ $eq: ["$type", "income"] }, "$amount", 0] },
          },
          totalExpenses: {
            $sum: { $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0] },
          },
          count: { $sum: 1 },
        },
      },
    ]);

    const summary = result[0] || {
      totalIncome: 0,
      totalExpenses: 0,
      count: 0,
    };
    summary.netBalance = summary.totalIncome - summary.totalExpenses;
    delete summary._id;

    res.json({ success: true, data: summary });
  } catch (error) {
    next(error);
  }
};

// GET /api/dashboard/category-breakdown — Category-wise totals
const getCategoryBreakdown = async (req, res, next) => {
  try {
    const { type = "expense", startDate, endDate } = req.query;

    const match = { type };
    if (startDate || endDate) {
      match.date = {};
      if (startDate) match.date.$gte = new Date(startDate);
      if (endDate) match.date.$lte = new Date(endDate);
    }

    const breakdown = await Transaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: "$category",
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]);

    // Calculate percentages
    const grandTotal = breakdown.reduce((sum, item) => sum + item.total, 0);
    const data = breakdown.map((item) => ({
      category: item._id,
      total: item.total,
      count: item.count,
      percentage: grandTotal > 0
        ? parseFloat(((item.total / grandTotal) * 100).toFixed(2))
        : 0,
    }));

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// GET /api/dashboard/trends — Monthly income/expense trends
const getTrends = async (req, res, next) => {
  try {
    const months = parseInt(req.query.months) || 6;

    // Get data for last N months
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    const trends = await Transaction.aggregate([
      { $match: { date: { $gte: startDate } } },
      {
        $group: {
          _id: {
            year: { $year: "$date" },
            month: { $month: "$date" },
          },
          income: {
            $sum: { $cond: [{ $eq: ["$type", "income"] }, "$amount", 0] },
          },
          expense: {
            $sum: { $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0] },
          },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    const data = trends.map((item) => ({
      year: item._id.year,
      month: item._id.month,
      income: item.income,
      expense: item.expense,
      net: item.income - item.expense,
    }));

    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

// GET /api/dashboard/recent — Recent transactions
const getRecentActivity = async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);

    const records = await Transaction.find()
      .populate("createdBy", "name")
      .sort({ date: -1 })
      .limit(limit);

    res.json({ success: true, data: records });
  } catch (error) {
    next(error);
  }
};

module.exports = { getSummary, getCategoryBreakdown, getTrends, getRecentActivity };
