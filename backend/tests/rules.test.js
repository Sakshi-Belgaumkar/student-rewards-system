// Unit + boundary-value tests for the business-rule engine (Gate 1: BR-01..BR-12, NR-01..NR-06).
// Pure functions only - no database needed:  npm test
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidPointValue, isValidRewardCost, validatePointValue, validateRewardCost, isCreditable,
  checkAwardHard, checkEvidence, evaluateAwardWarnings, checkRedemptionHard, assertNonNegativeBalance
} from '../src/rules/ruleEngine.js';
import { RULES } from '../src/rules/ruleRegister.js';

const ids = (list) => list.map((x) => x.ruleId);
const okAward = { studentId: 1, activityId: 2, submissionStatus: 'APPROVED', pointValue: 50, alreadyAwarded: false };
const reward = (over = {}) => ({ reward_status: 'ACTIVE', available_quantity: 3, required_points: 100, ...over });

describe('Rule register (B1/B2)', () => {
  test('has BR-01..BR-12 with the documented hard/soft split', () => {
    assert.equal(Object.keys(RULES).length, 12);
    const soft = Object.entries(RULES).filter(([, r]) => r.type === 'SOFT').map(([id]) => id);
    assert.deepEqual(soft, ['BR-09', 'BR-10', 'BR-11']);
  });
  test('failure messages match the Gate 1 document', () => {
    assert.equal(RULES['BR-06'].message, 'You do not have enough points to redeem this reward.');
    assert.equal(RULES['BR-03'].message, 'Points have already been awarded for this activity.');
    assert.equal(RULES['BR-12'].message, 'Enter a reward cost greater than zero.');
  });
});

describe('BR-01..BR-04 award hard rules', () => {
  test('valid approved award passes', () => assert.deepEqual(checkAwardHard(okAward), []));
  test('BR-01: pending activity is blocked', () =>
    assert.deepEqual(ids(checkAwardHard({ ...okAward, submissionStatus: 'PENDING' })), ['BR-01']));
  test('BR-01: rejected activity is blocked', () =>
    assert.deepEqual(ids(checkAwardHard({ ...okAward, submissionStatus: 'REJECTED' })), ['BR-01']));
  test('BR-02: missing student or activity is blocked', () => {
    assert.deepEqual(ids(checkAwardHard({ ...okAward, studentId: null })), ['BR-02']);
    assert.deepEqual(ids(checkAwardHard({ ...okAward, activityId: undefined })), ['BR-02']);
  });
  test('BR-03 / NR-06: first award accepted, second with same reference blocked', () => {
    assert.deepEqual(checkAwardHard({ ...okAward, alreadyAwarded: false }), []);
    assert.deepEqual(ids(checkAwardHard({ ...okAward, alreadyAwarded: true })), ['BR-03']);
  });
  test('multiple failures are all reported in rule-ID order', () =>
    assert.deepEqual(
      ids(checkAwardHard({ studentId: null, activityId: 1, submissionStatus: 'PENDING', pointValue: -1, alreadyAwarded: true })),
      ['BR-01', 'BR-02', 'BR-03', 'BR-04']));
});

describe('BR-04 / NR-05 point value (whole number >= 0)', () => {
  test('negative blocked', () => assert.equal(isValidPointValue(-1), false));
  test('fractional blocked', () => {
    assert.equal(isValidPointValue(2.5), false);
    assert.equal(isValidPointValue('2.5'), false);
  });
  test('zero passes numeric validation', () => assert.equal(isValidPointValue(0), true));
  test('positive whole number passes', () => {
    assert.equal(isValidPointValue(1), true);
    assert.equal(isValidPointValue('75'), true);
  });
  test('non-numeric / empty / null blocked', () => {
    for (const v of ['abc', '', null, undefined, NaN, Infinity, '-5', {}]) assert.equal(isValidPointValue(v), false, String(v));
  });
  test('zero is valid but not creditable (no ledger entry)', () => {
    assert.deepEqual(validatePointValue(0), []);
    assert.equal(isCreditable(0), false);
    assert.equal(isCreditable(1), true);
  });
  test('violation carries BR-04 message', () =>
    assert.equal(validatePointValue(-3)[0].message, 'Enter a valid whole-number point value of zero or more.'));
});

describe('BR-12 / NR-03 minimum reward cost (> 0)', () => {
  test('0 and negative blocked', () => {
    assert.deepEqual(ids(validateRewardCost(0)), ['BR-12']);
    assert.deepEqual(ids(validateRewardCost(-10)), ['BR-12']);
  });
  test('1 accepted', () => assert.deepEqual(validateRewardCost(1), []));
  test('fractional / non-numeric blocked', () => {
    assert.equal(isValidRewardCost(0.5), false);
    assert.equal(isValidRewardCost('x'), false);
    assert.equal(isValidRewardCost(''), false);
  });
});

describe('BR-09 / NR-01 award review threshold (> 500)', () => {
  const warn = (points) => ids(evaluateAwardWarnings({ points, recentAwardCount: 1, evidenceExpected: false }));
  test('499 -> no warning', () => assert.deepEqual(warn(499), []));
  test('500 -> no warning (boundary is exclusive)', () => assert.deepEqual(warn(500), []));
  test('501 -> review warning', () => assert.deepEqual(warn(501), ['BR-09']));
});

describe('BR-10 / NR-02 repeated awards (> 5 in 10 minutes)', () => {
  const warn = (n) => ids(evaluateAwardWarnings({ points: 10, recentAwardCount: n, evidenceExpected: false }));
  test('4 and 5 awards -> no warning', () => {
    assert.deepEqual(warn(4), []);
    assert.deepEqual(warn(5), []);
  });
  test('6 awards -> warning', () => assert.deepEqual(warn(6), ['BR-10']));
});

describe('BR-11 supporting evidence (soft)', () => {
  test('missing evidence where expected -> warning', () => {
    assert.deepEqual(ids(checkEvidence({ evidenceExpected: true, evidenceNote: '' })), ['BR-11']);
    assert.deepEqual(ids(checkEvidence({ evidenceExpected: true, evidenceNote: '   ' })), ['BR-11']);
    assert.deepEqual(ids(checkEvidence({ evidenceExpected: true, evidenceNote: null })), ['BR-11']);
  });
  test('present evidence, or not expected -> no warning', () => {
    assert.deepEqual(checkEvidence({ evidenceExpected: true, evidenceNote: 'Certificate link' }), []);
    assert.deepEqual(checkEvidence({ evidenceExpected: false, evidenceNote: '' }), []);
  });
  test('soft rules can all fire together and are all type SOFT', () => {
    const w = evaluateAwardWarnings({ points: 600, recentAwardCount: 6, evidenceExpected: true, evidenceNote: '' });
    assert.deepEqual(ids(w), ['BR-09', 'BR-10', 'BR-11']);
    assert.ok(w.every((x) => x.type === 'SOFT'));
  });
});

describe('BR-05 / BR-06 / BR-07 / NR-04 redemption', () => {
  test('BR-05: inactive reward blocked', () =>
    assert.deepEqual(ids(checkRedemptionHard({ reward: reward({ reward_status: 'INACTIVE' }), balance: 999 })), ['BR-05']));
  test('BR-05: out-of-stock reward blocked', () =>
    assert.deepEqual(ids(checkRedemptionHard({ reward: reward({ available_quantity: 0 }), balance: 999 })), ['BR-05']));
  test('BR-05: missing reward blocked', () =>
    assert.deepEqual(ids(checkRedemptionHard({ reward: null, balance: 999 })), ['BR-05']));
  test('NR-04: one point below cost -> blocked (BR-06)', () =>
    assert.deepEqual(ids(checkRedemptionHard({ reward: reward(), balance: 99 })), ['BR-06']));
  test('NR-04: exact balance -> allowed and leaves zero', () => {
    assert.deepEqual(checkRedemptionHard({ reward: reward(), balance: 100 }), []);
    assert.deepEqual(assertNonNegativeBalance(100, 100), []);
  });
  test('NR-04: higher balance -> allowed', () => {
    assert.deepEqual(checkRedemptionHard({ reward: reward(), balance: 101 }), []);
    assert.deepEqual(assertNonNegativeBalance(101, 100), []);
  });
  test('BR-07: would-be-negative balance blocked with BR-07 message', () => {
    const v = assertNonNegativeBalance(99, 100);
    assert.deepEqual(ids(v), ['BR-07']);
    assert.equal(v[0].message, 'Redemption blocked because the balance is insufficient.');
  });
  test('zero balance cannot redeem', () =>
    assert.deepEqual(ids(checkRedemptionHard({ reward: reward(), balance: 0 })), ['BR-06']));
});
