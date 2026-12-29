export class AppError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    Object.assign(this, extra);
  }
}

export const badRequest = (msg, extra) => new AppError(400, 'VALIDATION_ERROR', msg, extra);
export const unauthorized = (msg = 'Authentication required. Please sign in.') =>
  new AppError(401, 'UNAUTHORIZED', msg);
export const forbidden = (msg = 'You do not have permission to perform this action.') =>
  new AppError(403, 'FORBIDDEN', msg);
export const notFound = (msg = 'Record not found.') => new AppError(404, 'NOT_FOUND', msg);
export const conflict = (msg, extra) => new AppError(409, 'CONFLICT', msg, extra);

/** Wraps one or more rule-engine violations in a 422 error. The first message is shown to the user. */
export function ruleViolation(violations) {
  const list = Array.isArray(violations) ? violations : [violations];
  return new AppError(422, 'RULE_VIOLATION', list[0].message, {
    ruleId: list[0].ruleId,
    violations: list
  });
}

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
