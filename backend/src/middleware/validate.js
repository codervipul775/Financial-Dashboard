// Wraps a Zod schema and validates req.body
// Usage: validate(myZodSchema)

const validate = (schema) => {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      // Format Zod errors into a clean array
      const errors = result.error.errors.map((err) => ({
        field: err.path.join("."),
        message: err.message,
      }));

      return res.status(400).json({
        success: false,
        message: "Validation failed.",
        errors,
      });
    }

    // Replace body with parsed (cleaned) data
    req.body = result.data;
    next();
  };
};

module.exports = validate;
