// Reward and Redemption engine (Gate 2 A1.3, A4.2, B2.2).
import { pool, withTransaction } from '../../config/database.js';
import * as repo from './reward.repository.js';
import * as ledger from '../ledger/ledger.service.js';
import { badRequest, notFound, ruleViolation } from '../../utils/errors.js';
import { parseId, parsePaging } from '../../utils/validators.js';
import { buildViolation, checkRedemptionHard, assertNonNegativeBalance } from '../../rules/ruleEngine.js';

/**
 * FR-09: redeem a reward. Everything below happens in ONE database transaction:
 *   lock wallet -> idempotency check -> lock reward -> derive balance from ledger -> BR-05/06/07
 *   -> insert negative REDEEM ledger row -> decrement stock -> insert redemption  -> COMMIT.
 * Any failure rolls back ALL of it, so points are never deducted without a redemption record (and vice versa).
 * The wallet row lock serialises simultaneous requests from the same student, so the same points cannot be spent twice.
 */
export async function redeemReward({ studentId, rewardId: rewardIdRaw, requestKey }) {
  const rewardId = parseId(rewardIdRaw, 'Reward');
  if (typeof requestKey !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(requestKey)) {
    throw badRequest('A valid request key (8-64 letters, digits, - or _) is required.');
  }

  return withTransaction(async (client) => {
    const wallet = await ledger.lockWallet(client, studentId);

    // Idempotency: a repeated request with the same key returns the original result, never a second debit.
    const prior = await repo.findRedemptionByKey(client, studentId, requestKey);
    if (prior) {
      return { redemption: prior, balance: await ledger.getBalance(studentId, client), idempotent: true };
    }

    const reward = await repo.getRewardForUpdate(client, rewardId);
    if (!reward) throw notFound('Reward not found.');

    const balance = await ledger.getBalance(studentId, client);
    const hard = checkRedemptionHard({ reward, balance });                       // BR-05, BR-06
    if (hard.length) throw ruleViolation(hard);
    const negative = assertNonNegativeBalance(balance, reward.required_points);   // BR-07
    if (negative.length) throw ruleViolation(negative);

    const txn = await ledger.debitForRedemption(client, {
      studentId, walletId: wallet.wallet_id, points: reward.required_points, rewardName: reward.reward_name
    });
    if (!(await repo.decrementStock(client, rewardId))) throw ruleViolation(buildViolation('BR-05'));
    const redemptionId = await repo.insertRedemption(client, {
      student_id: studentId, reward_id: rewardId, transaction_id: txn.transaction_id,
      points_used: reward.required_points, request_key: requestKey
    });

    return {
      redemption: await repo.getRedemption(client, redemptionId),
      balance: balance - reward.required_points,
      idempotent: false
    };
  });
}

export const listMyRedemptions = (studentId) => repo.listRedemptionsByStudent(pool, studentId);
export const listAllRedemptions = (q) => repo.listAllRedemptions(pool, parsePaging(q));
