export async function insertAlert(db, a) {
  const { rows } = await db.query(
    `INSERT INTO suspicious_alerts (transaction_id, rule_id, alert_type, message)
     VALUES ($1,$2,$3,$4)
     ON CONFLICT ON CONSTRAINT uq_alert_txn_rule DO NOTHING
     RETURNING alert_id, transaction_id, rule_id, alert_type, message, alert_status, created_at`,
    [a.transaction_id, a.rule_id, a.alert_type, a.message]
  );
  return rows[0] || null;
}

export async function listAlerts(db, { status, limit, offset }) {
  const params = [];
  let where = '';
  if (status) { params.push(status); where = `WHERE al.alert_status = $1`; }
  params.push(limit, offset);
  const { rows } = await db.query(
    `SELECT al.alert_id, al.transaction_id, al.rule_id, al.alert_type, al.message, al.alert_status,
            al.created_at, al.reviewed_at, al.review_note,
            t.transaction_type, t.points_change, t.transaction_date, t.description,
            u.full_name AS student_name, sp.register_number,
            ru.full_name AS reviewed_by_name
       FROM suspicious_alerts al
       JOIN transactions t ON t.transaction_id = al.transaction_id
       JOIN student_profiles sp ON sp.student_id = t.student_id
       JOIN users u ON u.user_id = sp.user_id
       LEFT JOIN admin_profiles ap ON ap.admin_id = al.reviewed_by
       LEFT JOIN users ru ON ru.user_id = ap.user_id
       ${where}
      ORDER BY (al.alert_status = 'OPEN') DESC, al.created_at DESC, al.alert_id DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return rows;
}

export async function reviewAlert(db, { alertId, status, adminId, note }) {
  const { rows } = await db.query(
    `UPDATE suspicious_alerts
        SET alert_status = $2, reviewed_by = $3, reviewed_at = NOW(), review_note = $4
      WHERE alert_id = $1 AND alert_status = 'OPEN'
      RETURNING alert_id, alert_status, reviewed_at, review_note`,
    [alertId, status, adminId, note]
  );
  return rows[0] || null;
}

export async function getAlert(db, alertId) {
  const { rows } = await db.query(`SELECT alert_id, alert_status FROM suspicious_alerts WHERE alert_id = $1`, [alertId]);
  return rows[0] || null;
}
