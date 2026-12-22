const { z } = require('zod');

const reportRangeSchema = {
  query: z.object({
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format start_date harus YYYY-MM-DD').optional(),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format end_date harus YYYY-MM-DD').optional(),
  }),
};

module.exports = {
  reportRangeSchema,
};
