const { z } = require("zod");
const { CATEGORIES } = require("../config/constants");

const allCategories = [...CATEGORIES.income, ...CATEGORIES.expense];

const createRecordSchema = z
  .object({
    type: z.enum(["income", "expense"], {
      required_error: "Type must be 'income' or 'expense'",
    }),
    amount: z.number().positive("Amount must be greater than 0"),
    category: z.string().min(1, "Category is required"),
    description: z.string().max(500).optional().default(""),
    date: z.string().refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format",
    }),
  })
  .refine(
    (data) => {
      // Category must match the transaction type
      return CATEGORIES[data.type].includes(data.category);
    },
    {
      message: "Category does not match the transaction type",
      path: ["category"],
    }
  );

const updateRecordSchema = z
  .object({
    type: z.enum(["income", "expense"]).optional(),
    amount: z.number().positive("Amount must be greater than 0").optional(),
    category: z.string().optional(),
    description: z.string().max(500).optional(),
    date: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid date format",
      })
      .optional(),
  })
  .refine(
    (data) => {
      // If both type and category are provided, validate match
      if (data.type && data.category) {
        return CATEGORIES[data.type].includes(data.category);
      }
      return true;
    },
    {
      message: "Category does not match the transaction type",
      path: ["category"],
    }
  );

module.exports = { createRecordSchema, updateRecordSchema };
