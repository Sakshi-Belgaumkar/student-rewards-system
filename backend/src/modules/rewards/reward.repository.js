// Data access for the Reward and Redemption engine.
const REWARD_COLS = `reward_id, reward_name, description, required_points, available_quantity, reward_status,
  CASE WHEN reward_status <> 'ACTIVE' THEN 'INACTIVE'
       WHEN available_quantity <= 0   THEN 'OUT_OF_STOCK'
       ELSE 'AVAILABLE' END AS availability`;

export async function listRewards(db, { onlyActive }) {
  const { rows } = await db.query(
    `SELECT ${REWARD_COLS} FROM rewards ${onlyActive ? `WHERE reward_status = 'ACTIVE'` : ''}
      ORDER BY required_points ASC, reward_name ASC`
  );
  return rows;
}
export async function getReward(db, id) {
  const { rows } = await db.query(`SELECT ${REWARD_COLS} FROM rewards WHERE reward_id = $1`, [id]);
  return rows[0] || null;
}
export async function getRewardForUpdate(db, id) {
  const { rows } = await db.query(
    `SELECT reward_id, reward_name, required_points, available_quantity, reward_status
       FROM rewards WHERE reward_id = $1 FOR UPDATE`, [id]);
  return rows[0] || null;
}
export async function insertReward(db, r) {
  const { rows } = await db.query(
    `INSERT INTO rewards (reward_name, description, required_points, available_quantity, reward_status)
     VALUES ($1,$2,$3,$4,$5) RETURNING reward_id`,
    [r.reward_name, r.description, r.required_points, r.available_quantity, r.reward_status]
  );
  return rows[0].reward_id;
}
export async function updateReward(db, id, r) {
  const { rowCount } = await db.query(
    `UPDATE rewards SET reward_name=$2, description=$3, required_points=$4, available_quantity=$5, reward_status=$6
      WHERE reward_id=$1`,
    [id, r.reward_name, r.description, r.required_points, r.available_quantity, r.reward_status]
  );
  return rowCount > 0;
}
/** Atomic guard: only decrements while stock remains, so stock can never go below zero. */
export async function decrementStock(db, id) {
  const { rows } = await db.query(
    `UPDATE rewards SET available_quantity = available_quantity - 1
      WHERE reward_id = $1 AND available_quantity > 0 RETURNING available_quantity`, [id]);
  return rows[0] || null;
}

export async function insertRedemption(db, r) {
  const { rows } = await db.query(
    `INSERT INTO redemptions (student_id, reward_id, transaction_id, points_used, request_key)
     VALUES ($1,$2,$3,$4,$5) RETURNING redemption_id`,
    [r.student_id, r.reward_id, r.transaction_id, r.points_used, r.request_key]
  );
  return rows[0].redemption_id;
}
const REDEMPTION_SELECT = `
  SELECT r.redemption_id, r.student_id, r.reward_id, r.transaction_id, r.points_used, r.status, r.redeemed_at,
         rw.reward_name, u.full_name AS student_name, sp.register_number
    FROM redemptions r
    JOIN rewards rw ON rw.reward_id = r.reward_id
    JOIN student_profiles sp ON sp.student_id = r.student_id
    JOIN users u ON u.user_id = sp.user_id`;
export async function getRedemption(db, id) {
  const { rows } = await db.query(`${REDEMPTION_SELECT} WHERE r.redemption_id = $1`, [id]);
  return rows[0] || null;
}
export async function findRedemptionByKey(db, studentId, key) {
  const { rows } = await db.query(`${REDEMPTION_SELECT} WHERE r.student_id = $1 AND r.request_key = $2`, [studentId, key]);
  return rows[0] || null;
}
export async function listRedemptionsByStudent(db, studentId) {
  const { rows } = await db.query(`${REDEMPTION_SELECT} WHERE r.student_id = $1 ORDER BY r.redeemed_at DESC, r.redemption_id DESC`, [studentId]);
  return rows;
}
export async function listAllRedemptions(db, { limit, offset }) {
  const { rows } = await db.query(`${REDEMPTION_SELECT} ORDER BY r.redeemed_at DESC, r.redemption_id DESC LIMIT $1 OFFSET $2`, [limit, offset]);
  return rows;
}
