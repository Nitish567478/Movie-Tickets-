import ApiError from '../utils/ApiError.js';

export const validateRequest = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || source,
      message: issue.message,
    }));
    return next(new ApiError(400, 'Validation failed', errors));
  }

  req[source] = result.data;
  return next();
};

export default validateRequest;
