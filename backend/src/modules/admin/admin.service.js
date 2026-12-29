import { pool } from '../../config/database.js';
import { notFound } from '../../utils/errors.js';
import { parseId, parseEnum } from '../../utils/validators.js';

/** Student accounts with their ledger-derived balance. */
export async function listStudents() {
  const { rows } = await pool.query(
    `SELECT sp.student_id, u.user_id, u.full_name, u.email, u.account_status,
            sp.register_number, sp.department, sp.study_year,
            COALESCE(SUM(t.points_change), 0)::int AS balance
       FROM student_profiles sp
       JOIN users u ON u.user_id = sp.user_id
       LEFT JOIN transactions t ON t.student_id = sp.student_id
      GROUP BY sp.student_id, u.user_id
      ORDER BY u.full_name`
  );
  return rows;
}

/** Activate / deactivate a student account (user management). */
export async function setStudentStatus(studentIdRaw, body = {}) {
  const studentId = parseId(studentIdRaw, 'Student');
  const status = parseEnum(body.account_status, 'Account status', ['ACTIVE', 'INACTIVE']);
  const { rows } = await pool.query(
    `UPDATE users SET account_status = $2
      WHERE user_id = (SELECT user_id FROM student_profiles WHERE student_id = $1)
      RETURNING user_id, account_status`,
    [studentId, status]
  );
  if (!rows[0]) throw notFound('Student not found.');
  return rows[0];
}

/** Administrator dashboard: summary counts plus basic points analytics (Gate 0 course-area 4). */
export async function getDashboard() {
  const one = async (sql) => (await pool.query(sql)).rows[0];
  const [students, pending, alerts, points, rewards] = await Promise.all([
    one(`SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE u.account_status='ACTIVE')::int AS active
           FROM student_profiles sp JOIN users u ON u.user_id = sp.user_id`),
    one(`SELECT COUNT(*)::int AS n FROM activity_submissions WHERE status = 'PENDING'`),
    one(`SELECT COUNT(*)::int AS n FROM suspicious_alerts WHERE alert_status = 'OPEN'`),
    one(`SELECT COALESCE(SUM(points_change) FILTER (WHERE transaction_type='EARN'),0)::int AS awarded,
                COALESCE(SUM(-points_change) FILTER (WHERE transaction_type='REDEEM'),0)::int AS redeemed,
                COALESCE(SUM(points_change),0)::int AS in_circulation
           FROM transactions`),
    one(`SELECT COUNT(*) FILTER (WHERE reward_status='ACTIVE')::int AS active,
                COUNT(*) FILTER (WHERE reward_status='ACTIVE' AND available_quantity=0)::int AS out_of_stock
           FROM rewards`)
  ]);
  const byType = await pool.query(
    `SELECT a.activity_type, COUNT(*)::int AS awards, SUM(t.points_change)::int AS points
       FROM transactions t
       JOIN activity_submissions s ON s.submission_id = t.activity_submission_id
       JOIN activities a ON a.activity_id = s.activity_id
      WHERE t.transaction_type = 'EARN'
      GROUP BY a.activity_type ORDER BY points DESC`
  );
  const recent = await pool.query(
    `SELECT t.transaction_id, u.full_name AS student_name, t.transaction_type, t.points_change, t.description, t.transaction_date
       FROM transactions t JOIN student_profiles sp ON sp.student_id = t.student_id JOIN users u ON u.user_id = sp.user_id
      ORDER BY t.transaction_date DESC, t.transaction_id DESC LIMIT 6`
  );
  return {
    students, pending_submissions: pending.n, open_alerts: alerts.n,
    points, rewards, points_by_activity_type: byType.rows, recent_transactions: recent.rows
  };
}
