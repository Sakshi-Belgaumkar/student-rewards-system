import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/database.js';
import { unauthorized, forbidden, asyncHandler } from '../utils/errors.js';

/** Verifies the Bearer JWT, loads the CURRENT user row (role/status can change) and sets req.user. */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw unauthorized('Your session has expired. Please sign in again.');
  }

  const { rows } = await query(
    `SELECT u.user_id, u.full_name, u.email, u.role, u.account_status, sp.student_id, ap.admin_id
       FROM users u
       LEFT JOIN student_profiles sp ON sp.user_id = u.user_id
       LEFT JOIN admin_profiles  ap ON ap.user_id = u.user_id
      WHERE u.user_id = $1`,
    [payload.sub]
  );
  const u = rows[0];
  if (!u) throw unauthorized('Account not found. Please sign in again.');
  if (u.account_status !== 'ACTIVE') throw forbidden('This account is inactive.');

  req.user = {
    userId: u.user_id,
    fullName: u.full_name,
    email: u.email,
    role: u.role,
    studentId: u.student_id,
    adminId: u.admin_id
  };
  next();
});

/** Role-based access control (FR-02, NFR-04). */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(forbidden('You do not have permission to perform this action.'));
  }
  next();
};

export const adminOnly = requireRole('ADMIN');
export const studentOnly = requireRole('STUDENT');
