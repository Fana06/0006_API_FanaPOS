const { BadRequestError } = require('../utils/errors');

/**
 * Validates request body, query, and params against Zod schemas (REQ-13).
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
function validate(schemas = {}) {
  return (req, res, next) => {
    const errors = [];

    for (const target of ['params', 'query', 'body']) {
      const schema = schemas[target];
      if (!schema) continue;

      const parsed = schema.safeParse(req[target]);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          errors.push({
            location: target,
            field: issue.path.join('.') || target,
            message: issue.message,
          });
        }
      } else if (target === 'query') {
        // In Express 5 req.query is a getter; store validated query cleanly in req.validatedQuery
        req.validatedQuery = parsed.data;
      } else if (target === 'params') {
        req.validatedParams = parsed.data;
      } else {
        req.body = parsed.data;
      }
    }

    if (errors.length > 0) {
      return next(new BadRequestError('Data input tidak lengkap atau tidak valid', errors));
    }

    return next();
  };
}

module.exports = validate;
