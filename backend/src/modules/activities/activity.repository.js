// Data access for the Activity Management engine.

/* ----- point rules ----- */
export async function listRules(db) {
  const { rows } = await db.query(
    `SELECT rule_id, activity_type, points_value, evidence_expected, is_active FROM point_rules ORDER BY activity_type`
  );
  return rows;
}
export async function getRule(db, ruleId) {
  const { rows } = await db.query(
    `SELECT rule_id, activity_type, points_value, evidence_expected, is_active FROM point_rules WHERE rule_id = $1`, [ruleId]
  );
  return rows[0] || null;
}
export async function insertRule(db, r) {
  const { rows } = await db.query(
    `INSERT INTO point_rules (activity_type, points_value, evidence_expected, is_active)
     VALUES ($1,$2,$3,$4) RETURNING rule_id, activity_type, points_value, evidence_expected, is_active`,
    [r.activity_type, r.points_value, r.evidence_expected, r.is_active]
  );
  return rows[0];
}
export async function updateRule(db, ruleId, r) {
  const { rows } = await db.query(
    `UPDATE point_rules SET activity_type=$2, points_value=$3, evidence_expected=$4, is_active=$5
      WHERE rule_id=$1 RETURNING rule_id, activity_type, points_value, evidence_expected, is_active`,
    [ruleId, r.activity_type, r.points_value, r.evidence_expected, r.is_active]
  );
  return rows[0] || null;
}
/** Keeps the denormalised activities.activity_type in step with its point rule. */
export async function syncActivityType(db, ruleId, activityType) {
  await db.query(`UPDATE activities SET activity_type = $2 WHERE rule_id = $1`, [ruleId, activityType]);
}

/* ----- activities ----- */
const ACTIVITY_SELECT = `
  SELECT a.activity_id, a.activity_name, a.activity_type, a.activity_date, a.description, a.rule_id,
         pr.points_value, pr.evidence_expected, pr.is_active AS rule_active
    FROM activities a JOIN point_rules pr ON pr.rule_id = a.rule_id`;

export async function listActivities(db) {
  const { rows } = await db.query(`${ACTIVITY_SELECT} ORDER BY a.activity_date DESC, a.activity_id DESC`);
  return rows;
}
export async function getActivity(db, id) {
  const { rows } = await db.query(`${ACTIVITY_SELECT} WHERE a.activity_id = $1`, [id]);
  return rows[0] || null;
}
export async function insertActivity(db, a) {
  const { rows } = await db.query(
    `INSERT INTO activities (activity_name, activity_type, activity_date, description, rule_id, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING activity_id`,
    [a.activity_name, a.activity_type, a.activity_date, a.description, a.rule_id, a.created_by]
  );
  return rows[0].activity_id;
}
export async function updateActivity(db, id, a) {
  const { rowCount } = await db.query(
    `UPDATE activities SET activity_name=$2, activity_type=$3, activity_date=$4, description=$5, rule_id=$6
      WHERE activity_id=$1`,
    [id, a.activity_name, a.activity_type, a.activity_date, a.description, a.rule_id]
  );
  return rowCount > 0;
}
export async function deleteActivity(db, id) {
  const { rowCount } = await db.query(`DELETE FROM activities WHERE activity_id = $1`, [id]);
  return rowCount > 0;
}

/* ----- submissions ----- */
const SUBMISSION_SELECT = `
  SELECT s.submission_id, s.student_id, s.activity_id, s.status, s.evidence_note, s.submitted_at,
         s.verified_at, s.review_note,
         a.activity_name, a.activity_type, a.activity_date,
         pr.points_value, pr.evidence_expected,
         u.full_name AS student_name, sp.register_number,
         vu.full_name AS verified_by_name
    FROM activity_submissions s
    JOIN activities a ON a.activity_id = s.activity_id
    JOIN point_rules pr ON pr.rule_id = a.rule_id
    JOIN student_profiles sp ON sp.student_id = s.student_id
    JOIN users u ON u.user_id = sp.user_id
    LEFT JOIN admin_profiles ap ON ap.admin_id = s.verified_by
    LEFT JOIN users vu ON vu.user_id = ap.user_id`;

export async function insertSubmission(db, s) {
  const { rows } = await db.query(
    `INSERT INTO activity_submissions (student_id, activity_id, evidence_note)
     VALUES ($1,$2,$3) RETURNING submission_id`,
    [s.student_id, s.activity_id, s.evidence_note]
  );
  return rows[0].submission_id;
}
export async function getSubmission(db, id) {
  const { rows } = await db.query(`${SUBMISSION_SELECT} WHERE s.submission_id = $1`, [id]);
  return rows[0] || null;
}
/** Row-locks the submission so two administrators cannot process it at the same time. */
export async function lockSubmission(db, id) {
  const { rows } = await db.query(
    `SELECT submission_id, student_id, activity_id, status FROM activity_submissions WHERE submission_id = $1 FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
}
export async function listByStudent(db, studentId) {
  const { rows } = await db.query(`${SUBMISSION_SELECT} WHERE s.student_id = $1 ORDER BY s.submitted_at DESC, s.submission_id DESC`, [studentId]);
  return rows;
}
export async function listAllSubmissions(db, { status, limit, offset }) {
  const params = [];
  let where = '';
  if (status) { params.push(status); where = 'WHERE s.status = $1'; }
  params.push(limit, offset);
  const { rows } = await db.query(
    `${SUBMISSION_SELECT} ${where}
      ORDER BY (s.status = 'PENDING') DESC, s.submitted_at DESC, s.submission_id DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return rows;
}
export async function setSubmissionDecision(db, { id, status, adminId, note }) {
  await db.query(
    `UPDATE activity_submissions
        SET status=$2, verified_by=$3, verified_at=NOW(), review_note=$4
      WHERE submission_id=$1`,
    [id, status, adminId, note]
  );
}
