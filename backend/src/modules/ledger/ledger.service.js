// Wallet and Ledger engine (Gate 2 A1.2). The only module that writes point changes.
import { pool, withTransaction } from '../../config/database.js';
import * as repo from './ledger.repository.js';
import { notFound, ruleViolation, badRequest } from '../../utils/errors.js';
import { parseId, parseIntField, reqString, parsePaging, parseEnum } from '../../utils/validators.js';
import { MAX_POINTS } from '../../config/rulesConfig.js';
import { buildViolation, checkAwardHard, isCreditable, assertNonNegativeBalance } from '../../rules/ruleEngine.js';
import { analyseTransaction } from '../anomaly/anomaly.service.js';

/* ---------- reads ---------- */

/** FR-07: earned, redeemed and available balance (balance = credits + adjustments - redemptions). */
export async function getWalletSummary(studentId, db = pool) {
  const summary = await repo.getSummary(db, studentId);
  if (!summary) throw notFound('Student wallet not found.');
  return summary;
}

export async function getBalance(studentId, db = pool) {
  const balance = await repo.getBalance(db, studentId);
  if (balance === null) throw notFound('Student wallet not found.');
  return balance;
}

/** Locks the student's wallet row so concurrent redemptions for one student are serialised (Gate 2 B2.2). */
export async function lockWallet(client, studentId) {
  const wallet = await repo.getWalletByStudent(client, studentId, { lock: true });
  if (!wallet) throw notFound('Student wallet not found.');
  return wallet;
}

/** FR-13: a student's own history. */
export async function getStudentHistory(studentId, queryParams) {
  return repo.listByStudent(pool, studentId, parsePaging(queryParams));
}

/** FR-13: administrators review all records. */
export async function listAllTransactions(queryParams) {
  const { limit, offset } = parsePaging(queryParams);
  const studentId = queryParams.student_id ? parseId(queryParams.student_id, 'Student') : null;
  const type = queryParams.type ? parseEnum(queryParams.type, 'Type', ['EARN', 'REDEEM', 'ADJUST']) : null;
  return repo.listAll(pool, { studentId, type, limit, offset });
}

/* ---------- writes ---------- */

/**
 * Activity engine -> Ledger: award points for an approved submission (Gate 2 A3).
 * MUST run inside the caller's database transaction so approval + EARN entry succeed or fail together (B2.1).
 */
export async function awardPoints(client, { submissionId, approvedBy }) {
  const ctx = await repo.getAwardContext(client, submissionId);
  if (!ctx) throw notFound('Submission not found.');

  const alreadyAwarded = !!(await repo.findEarnBySubmission(client, submissionId));
  const violations = checkAwardHard({
    studentId: ctx.student_id,
    activityId: ctx.activity_id,
    submissionStatus: ctx.status,
    pointValue: ctx.points_value,
    alreadyAwarded
  });
  if (violations.length) throw ruleViolation(violations);

  const points = Number(ctx.points_value);
  if (!isCreditable(points)) {
    // A zero-point rule is valid (NR-05) but there is no point change, so no ledger entry is needed.
    const balance = await repo.getBalance(client, ctx.student_id);
    return { transaction: null, pointsCredited: 0, balance, context: ctx };
  }

  const wallet = await lockWallet(client, ctx.student_id);
  let transaction;
  try {
    transaction = await repo.insertTransaction(client, {
      student_id: ctx.student_id,
      wallet_id: wallet.wallet_id,
      transaction_type: 'EARN',
      points_change: points,
      description: `Activity approved: ${ctx.activity_name}`,
      activity_submission_id: submissionId,
      created_by: approvedBy
    });
  } catch (err) {
    if (err.code === '23505') throw ruleViolation(buildViolation('BR-03'));   // duplicate award reference
    const e = ruleViolation(buildViolation('BR-08'));                          // ledger write failed
    e.cause = err;
    throw e;
  }
  const balance = await repo.getBalance(client, ctx.student_id);
  return { transaction, pointsCredited: points, balance, context: ctx };
}

/** Reward engine -> Ledger: write the negative REDEEM entry (inside the caller's transaction). */
export async function debitForRedemption(client, { studentId, walletId, points, rewardName }) {
  try {
    return await repo.insertTransaction(client, {
      student_id: studentId,
      wallet_id: walletId,
      transaction_type: 'REDEEM',
      points_change: -Math.abs(points),
      description: `Redeemed: ${rewardName}`
    });
  } catch (err) {
    const e = ruleViolation(buildViolation('BR-08'));
    e.cause = err;
    throw e;
  }
}

/** FR-10: administrator adjustment (positive or negative) with a mandatory explanation. */
export async function adjustPoints(adminId, body = {}) {
  const studentId = parseId(body.student_id, 'Student');
  const change = parseIntField(body.points_change, 'Points change', { min: -MAX_POINTS, max: MAX_POINTS });
  if (change === 0) throw badRequest('Points change must not be zero.');
  const description = reqString(body.description, 'Reason for adjustment', { max: 255 });

  const result = await withTransaction(async (client) => {
    if (!(await repo.studentExists(client, studentId))) throw notFound('Student not found.');
    const wallet = await lockWallet(client, studentId);
    const balance = await repo.getBalance(client, studentId);
    if (assertNonNegativeBalance(balance, -change).length) {
      throw ruleViolation({
        ruleId: 'BR-07',
        type: 'HARD',
        message: 'Adjustment blocked because the balance would become negative.'
      });
    }
    let transaction;
    try {
      transaction = await repo.insertTransaction(client, {
        student_id: studentId, wallet_id: wallet.wallet_id, transaction_type: 'ADJUST',
        points_change: change, description: `Adjustment: ${description}`, created_by: adminId
      });
    } catch (err) {
      const e = ruleViolation(buildViolation('BR-08'));
      e.cause = err;
      throw e;
    }
    return { transaction, balance: balance + change };
  });

  await analyseTransaction(result.transaction);   // after COMMIT; failures never undo the ledger entry
  return result;
}
