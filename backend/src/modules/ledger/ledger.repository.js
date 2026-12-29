// Data access for the Wallet and Ledger engine. `db` is either the pool or a transaction client.

export async function getWalletByStudent(db, studentId, { lock = false } = {}) {
  const { rows } = await db.query(
    `SELECT wallet_id, student_id FROM wallets WHERE student_id = $1 ${lock ? 'FOR UPDATE' : ''}`,
    [studentId]
  );
  return rows[0] || null;
}

/** Gate 2 B1.1 aggregation query: the balance is DERIVED from the ledger, never stored. */
export async function getBalance(db, studentId) {
  const { rows } = await db.query(
    `SELECT w.student_id, COALESCE(SUM(t.points_change), 0)::int AS available_balance
       FROM wallets w
       LEFT JOIN transactions t ON t.wallet_id = w.wallet_id
      WHERE w.student_id = $1
      GROUP BY w.student_id`,
    [studentId]
  );
  return rows[0] ? rows[0].available_balance : null;
}

export async function getSummary(db, studentId) {
  const { rows } = await db.query(
    `SELECT w.wallet_id, w.student_id,
            COALESCE(SUM(t.points_change), 0)::int AS available_balance,
            COALESCE(SUM(t.points_change)  FILTER (WHERE t.transaction_type = 'EARN'),   0)::int AS total_earned,
            COALESCE(SUM(-t.points_change) FILTER (WHERE t.transaction_type = 'REDEEM'), 0)::int AS total_redeemed,
            COALESCE(SUM(t.points_change)  FILTER (WHERE t.transaction_type = 'ADJUST'), 0)::int AS net_adjustments,
            COUNT(t.transaction_id)::int AS transaction_count
       FROM wallets w
       LEFT JOIN transactions t ON t.wallet_id = w.wallet_id
      WHERE w.student_id = $1
      GROUP BY w.wallet_id, w.student_id`,
    [studentId]
  );
  return rows[0] || null;
}

export async function insertTransaction(db, t) {
  const { rows } = await db.query(
    `INSERT INTO transactions
       (student_id, wallet_id, transaction_type, points_change, description, activity_submission_id, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING transaction_id, student_id, wallet_id, transaction_type, points_change, description,
               activity_submission_id, created_by, transaction_date`,
    [t.student_id, t.wallet_id, t.transaction_type, t.points_change, t.description || null,
     t.activity_submission_id || null, t.created_by || null]
  );
  return rows[0];
}

export async function findEarnBySubmission(db, submissionId) {
  const { rows } = await db.query(
    `SELECT transaction_id FROM transactions WHERE activity_submission_id = $1 AND transaction_type = 'EARN'`,
    [submissionId]
  );
  return rows[0] || null;
}

/** Facts the ledger needs to validate an award (BR-01..BR-04). Read-only. */
export async function getAwardContext(db, submissionId) {
  const { rows } = await db.query(
    `SELECT s.submission_id, s.student_id, s.activity_id, s.status, s.evidence_note,
            a.activity_name, a.rule_id, pr.points_value, pr.evidence_expected
       FROM activity_submissions s
       JOIN activities  a  ON a.activity_id = s.activity_id
       JOIN point_rules pr ON pr.rule_id    = a.rule_id
      WHERE s.submission_id = $1`,
    [submissionId]
  );
  return rows[0] || null;
}

export async function listByStudent(db, studentId, { limit, offset }) {
  const { rows } = await db.query(
    `SELECT * FROM (
        SELECT t.transaction_id, t.transaction_type, t.points_change, t.description, t.transaction_date,
               t.activity_submission_id,
               SUM(t.points_change) OVER (ORDER BY t.transaction_date, t.transaction_id)::int AS balance_after
          FROM transactions t
         WHERE t.student_id = $1
     ) x
     ORDER BY transaction_date DESC, transaction_id DESC
     LIMIT $2 OFFSET $3`,
    [studentId, limit, offset]
  );
  return rows;
}

export async function listAll(db, { studentId, type, limit, offset }) {
  const params = [];
  const where = [];
  if (studentId) { params.push(studentId); where.push(`t.student_id = $${params.length}`); }
  if (type) { params.push(type); where.push(`t.transaction_type = $${params.length}`); }
  params.push(limit, offset);
  const { rows } = await db.query(
    `SELECT t.transaction_id, t.student_id, u.full_name AS student_name, sp.register_number,
            t.transaction_type, t.points_change, t.description, t.transaction_date,
            t.activity_submission_id, t.created_by,
            COUNT(*) OVER()::int AS total_count
       FROM transactions t
       JOIN student_profiles sp ON sp.student_id = t.student_id
       JOIN users u ON u.user_id = sp.user_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY t.transaction_date DESC, t.transaction_id DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return rows;
}

/**
 * BR-10 helper: number of EARN transactions for the student inside the window that ENDS at the given
 * transaction (that transaction included). Both timestamps are compared inside PostgreSQL, so full
 * microsecond precision is kept (a JS Date would truncate to milliseconds).
 */
export async function countEarnsInWindow(db, studentId, transactionId, minutes) {
  const { rows } = await db.query(
    `SELECT COUNT(*)::int AS n
       FROM transactions t
       JOIN transactions cur ON cur.transaction_id = $2
      WHERE t.student_id = $1
        AND t.transaction_type = 'EARN'
        AND t.transaction_date <= cur.transaction_date
        AND t.transaction_date >  cur.transaction_date - ($3::int * INTERVAL '1 minute')`,
    [studentId, transactionId, minutes]
  );
  return rows[0].n;
}

export async function studentExists(db, studentId) {
  const { rows } = await db.query(`SELECT 1 FROM student_profiles WHERE student_id = $1`, [studentId]);
  return rows.length > 0;
}
