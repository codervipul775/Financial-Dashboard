const { z } = require("zod");

const updateUserSchema = z.object({
  name: z.string().min(2).max(50).trim().optional(),
  role: z.enum(["viewer", "analyst", "admin"]).optional(),
  isActive: z.boolean().optional(),
});

module.exports = { updateUserSchema };
