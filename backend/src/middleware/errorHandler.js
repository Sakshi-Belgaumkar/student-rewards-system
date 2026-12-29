import { AppError } from '../utils/errors.js';

// Friendly messages for database constraint violations (constraint names come from schema.sql).
const CONSTRAINT_MESSAGES = {
  uq_users_email: 'An account with this email already exists.',
  uq_student_register_number: 'This register number is already registered.',
  uq_point_rules_type: 'A point rule for this activity type already exists.',
  uq_submission_student_activity: 'You have already submitted this activity.',
  uq_reward_name: 'A reward with this name already exists.',
  uq_txn_submission: 'Points have already been awarded for this activity.',
  uq_red_request: 'This redemption request was already processed.'
};

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `Route not found: ${req.method} ${req.originalUrl}` }
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    const error = { code: err.code, message: err.message };
    if (err.ruleId) error.ruleId = err.ruleId;
    if (err.violations) error.violations = err.violations;
    return res.status(err.status).json({ success: false, error });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Request body is not valid JSON.' } });
  }

  // PostgreSQL error codes
  if (err.code === '23505') {
    return res.status(409).json({
      success: false,
      error: { code: 'CONFLICT', message: CONSTRAINT_MESSAGES[err.constraint] || 'This record already exists.' }
    });
  }
  if (err.code === '23503') {
    return res.status(409).json({
      success: false,
      error: { code: 'CONFLICT', message: 'This record is referenced by other records, or refers to a record that does not exist.' }
    });
  }
  if (err.code === '23514' || err.code === '22003' || err.code === '22P02') {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'One of the submitted values is invalid.' } });
  }

  console.error('[error]', req.method, req.originalUrl, err);
  res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on the server. Please try again.' }
  });
}
