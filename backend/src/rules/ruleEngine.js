// Pure, database-free implementation of the Gate 1 business rules (BR-01 .. BR-12).
// Every function returns an array of violations / warnings: [] means "all rules passed".
// Keeping this layer pure makes it easy to modify and to unit-test with boundary values.
import { RULES } from './ruleRegister.js';
import { RULE_CONFIG } from '../config/rulesConfig.js';

export function buildViolation(ruleId) {
  const rule = RULES[ruleId];
  return { ruleId, type: rule.type, message: rule.message };
}

const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

/** BR-04 / NR-05: whole number >= 0. Accepts integers or plain digit strings. */
export function isValidPointValue(v) {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 0;
  if (typeof v === 'string' && /^\d+$/.test(v.trim())) return Number.isSafeInteger(Number(v.trim()));
  return false;
}

/** BR-12 / NR-03: whole number strictly greater than 0. */
export function isValidRewardCost(v) {
  if (typeof v === 'number') return Number.isInteger(v) && v > 0;
  if (typeof v === 'string' && /^\d+$/.test(v.trim())) {
    const n = Number(v.trim());
    return Number.isSafeInteger(n) && n > 0;
  }
  return false;
}

export const validatePointValue = (v) => (isValidPointValue(v) ? [] : [buildViolation('BR-04')]);
export const validateRewardCost = (v) => (isValidRewardCost(v) ? [] : [buildViolation('BR-12')]);

/** A zero-point rule passes numeric validation (NR-05) but there is nothing to credit. */
export const isCreditable = (points) => Number(points) > 0;

/**
 * Hard rules checked before points are credited (BR-01..BR-04), returned in rule-ID order.
 * @param {{studentId, activityId, submissionStatus, pointValue, alreadyAwarded}} ctx
 */
export function checkAwardHard({ studentId, activityId, submissionStatus, pointValue, alreadyAwarded }) {
  const v = [];
  if (submissionStatus !== 'APPROVED') v.push(buildViolation('BR-01'));
  if (!studentId || !activityId) v.push(buildViolation('BR-02'));
  if (alreadyAwarded) v.push(buildViolation('BR-03'));
  if (!isValidPointValue(pointValue)) v.push(buildViolation('BR-04'));
  return v;
}

/** BR-11: evidence note missing where the activity type normally expects one. */
export function checkEvidence({ evidenceExpected, evidenceNote }) {
  return evidenceExpected && isBlank(evidenceNote) ? [buildViolation('BR-11')] : [];
}

/**
 * Soft rules (BR-09..BR-11). They never block; they are recorded for administrator review.
 * `recentAwardCount` is the number of awards to the student inside the window, INCLUDING this one.
 */
export function evaluateAwardWarnings({ points, recentAwardCount, evidenceExpected, evidenceNote }) {
  const w = [];
  if (Number(points) > RULE_CONFIG.REVIEW_THRESHOLD) w.push(buildViolation('BR-09'));
  if (Number(recentAwardCount) > RULE_CONFIG.REPEAT_AWARD_LIMIT) w.push(buildViolation('BR-10'));
  w.push(...checkEvidence({ evidenceExpected, evidenceNote }));
  return w;
}

/** Hard rules for redemption: BR-05 (reward active + in stock) and BR-06 (balance >= cost). */
export function checkRedemptionHard({ reward, balance }) {
  const v = [];
  const available =
    reward && reward.reward_status === 'ACTIVE' && Number(reward.available_quantity) > 0;
  if (!available) {
    v.push(buildViolation('BR-05'));
    return v;
  }
  if (Number(balance) < Number(reward.required_points)) v.push(buildViolation('BR-06'));
  return v;
}

/** BR-07: final invariant check - a redemption/adjustment must never leave a negative balance. */
export function assertNonNegativeBalance(balance, cost) {
  return Number(balance) - Number(cost) < 0 ? [buildViolation('BR-07')] : [];
}
