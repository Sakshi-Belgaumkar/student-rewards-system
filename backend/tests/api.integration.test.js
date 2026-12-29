// End-to-end API tests against a RUNNING server + PostgreSQL database.
//   1) npm run db:setup      2) npm run dev (in another terminal)      3) npm run test:api
// Each run creates its own users/rules/rewards (unique suffix) so it does not depend on seed data.
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.API_URL || 'http://localhost:5000/api';
const ADMIN_CODE = process.env.ADMIN_REGISTRATION_CODE || 'KLE-ADMIN-2026';
const RUN = Date.now().toString(36);
const PASSWORD = 'Test@12345';

async function api(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  let json = null;
  try { json = await res.json(); } catch { /* empty body */ }
  return { status: res.status, json };
}

const ctx = {};
let seq = 0;
const key = () => `it-${RUN}-${++seq}-${Math.random().toString(36).slice(2, 8)}`;

async function newStudent(label) {
  const email = `${label}.${RUN}@test.edu`;
  const r = await api('POST', '/auth/register', {
    body: { role: 'STUDENT', fullName: `Test ${label}`, email, password: PASSWORD,
            registerNumber: `T-${label}-${RUN}`.slice(0, 30), department: 'BCA', studyYear: 2 }
  });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  return { token: r.json.data.token, studentId: r.json.data.user.student_id, email };
}
async function newRule(points, { evidence = false, type } = {}) {
  const r = await api('POST', '/point-rules', { token: ctx.admin, body: { activity_type: type || `T-${RUN}-${++seq}`, points_value: points, evidence_expected: evidence } });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  return r.json.data;
}
async function newActivity(ruleId, name) {
  const r = await api('POST', '/activities', { token: ctx.admin, body: { activity_name: name || `Act ${RUN}-${++seq}`, activity_date: '2026-11-01', rule_id: ruleId } });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  return r.json.data;
}
async function submit(student, activityId, evidence_note) {
  return api('POST', '/activities/submissions', { token: student.token, body: { activity_id: activityId, evidence_note } });
}
const review = (id, decision, note) => api('POST', `/activities/submissions/${id}/review`, { token: ctx.admin, body: { decision, note } });
const balance = async (student) => (await api('GET', '/wallet', { token: student.token })).json.data.available_balance;
async function newReward(cost, { qty = 5, status = 'ACTIVE' } = {}) {
  const r = await api('POST', '/rewards', { token: ctx.admin, body: { reward_name: `Reward ${RUN}-${++seq}`, required_points: cost, available_quantity: qty, reward_status: status } });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  return r.json.data;
}
const redeem = (student, rewardId, k = key()) => api('POST', `/rewards/${rewardId}/redeem`, { token: student.token, body: { request_key: k } });
/** Gives a student exactly `points` via an admin adjustment. */
const fund = (student, points) => api('POST', '/transactions/adjust', { token: ctx.admin, body: { student_id: student.studentId, points_change: points, description: 'Test funding' } });

before(async () => {
  const health = await api('GET', '/health');
  assert.equal(health.status, 200, 'API/database not reachable - start the server first');
  const r = await api('POST', '/auth/register', {
    body: { role: 'ADMIN', fullName: 'Test Admin', email: `admin.${RUN}@test.edu`, password: PASSWORD, adminCode: ADMIN_CODE }
  });
  assert.equal(r.status, 201, `Admin registration failed (check ADMIN_REGISTRATION_CODE): ${JSON.stringify(r.json)}`);
  ctx.admin = r.json.data.token;
});

describe('FR-01 / FR-02 authentication and access control', () => {
  test('invalid credentials are rejected and no token is issued', async () => {
    const r = await api('POST', '/auth/login', { body: { email: 'nobody@test.edu', password: 'Wrong@123' } });
    assert.equal(r.status, 401);
    assert.equal(r.json.success, false);
    assert.equal(r.json.data, undefined);
  });
  test('valid credentials sign in and never expose the password hash (NFR-10)', async () => {
    ctx.alice = await newStudent('alice');
    const r = await api('POST', '/auth/login', { body: { email: ctx.alice.email, password: PASSWORD } });
    assert.equal(r.status, 200);
    assert.ok(r.json.data.token);
    assert.equal(JSON.stringify(r.json).includes('password_hash'), false);
  });
  test('duplicate email and weak password are rejected with clear messages', async () => {
    const dup = await api('POST', '/auth/register', { body: { fullName: 'X', email: ctx.alice.email, password: PASSWORD, registerNumber: `Z-${RUN}`, department: 'BCA', studyYear: 1 } });
    assert.equal(dup.status, 409);
    const weak = await api('POST', '/auth/register', { body: { fullName: 'X', email: `w.${RUN}@test.edu`, password: 'abc', registerNumber: `W-${RUN}`, department: 'BCA', studyYear: 1 } });
    assert.equal(weak.status, 400);
    assert.match(weak.json.error.message, /Password/);
  });
  test('admin registration needs the correct code', async () => {
    const r = await api('POST', '/auth/register', { body: { role: 'ADMIN', fullName: 'Bad', email: `bad.${RUN}@test.edu`, password: PASSWORD, adminCode: 'nope' } });
    assert.equal(r.status, 403);
  });
  test('NFR-04: students are denied every tested administrator-only action', async () => {
    const t = ctx.alice.token;
    const attempts = [
      api('GET', '/admin/dashboard', { token: t }),
      api('GET', '/transactions', { token: t }),
      api('GET', '/alerts', { token: t }),
      api('GET', '/point-rules', { token: t }),
      api('POST', '/rewards', { token: t, body: { reward_name: 'Hack', required_points: 1, available_quantity: 1 } }),
      api('POST', '/activities', { token: t, body: {} }),
      api('POST', '/activities/submissions/1/review', { token: t, body: { decision: 'APPROVE' } }),
      api('POST', '/transactions/adjust', { token: t, body: { student_id: ctx.alice.studentId, points_change: 1000, description: 'x' } }),
      api('GET', `/wallet/${ctx.alice.studentId}`, { token: t })
    ];
    for (const r of await Promise.all(attempts)) assert.equal(r.status, 403);
  });
  test('requests without a token are rejected', async () => {
    assert.equal((await api('GET', '/wallet')).status, 401);
    assert.equal((await api('GET', '/rewards')).status, 401);
  });
});

describe('FR-04..FR-06, BR-01..BR-04 activity approval and point award', () => {
  test('BR-02: submission without an activity reference is blocked', async () => {
    const r = await api('POST', '/activities/submissions', { token: ctx.alice.token, body: {} });
    assert.equal(r.status, 422);
    assert.equal(r.json.error.ruleId, 'BR-02');
  });
  test('BR-01: pending submission earns nothing; approval credits exactly once', async () => {
    const rule = await newRule(50);
    const act = await newActivity(rule.rule_id);
    const sub = await submit(ctx.alice, act.activity_id, 'proof');
    assert.equal(sub.status, 201);
    assert.equal(sub.json.data.status, 'PENDING');
    assert.equal(await balance(ctx.alice), 0);

    const ok = await review(sub.json.data.submission_id, 'APPROVE');
    assert.equal(ok.status, 200);
    assert.equal(ok.json.data.pointsCredited, 50);
    assert.equal(await balance(ctx.alice), 50);

    const again = await review(sub.json.data.submission_id, 'APPROVE');
    assert.equal(again.status, 409);                       // already processed -> no second award (BR-03 outcome)
    assert.equal(await balance(ctx.alice), 50);

    const hist = await api('GET', '/transactions/mine', { token: ctx.alice.token });
    const earns = hist.json.data.filter((t) => t.transaction_type === 'EARN');
    assert.equal(earns.length, 1);
    assert.equal(earns[0].points_change, 50);
    assert.ok(earns[0].transaction_id && earns[0].transaction_date);          // NFR-09
  });
  test('rejected submission earns nothing and cannot be approved later', async () => {
    const bob = await newStudent('bob');
    const act = await newActivity((await newRule(40)).rule_id);
    const sub = await submit(bob, act.activity_id, 'x');
    assert.equal((await review(sub.json.data.submission_id, 'REJECT', 'Not verified')).status, 200);
    assert.equal(await balance(bob), 0);
    assert.equal((await review(sub.json.data.submission_id, 'APPROVE')).status, 409);
    assert.equal(await balance(bob), 0);
  });
  test('a student cannot submit the same activity twice', async () => {
    const bob = await newStudent('dup');
    const act = await newActivity((await newRule(10)).rule_id);
    assert.equal((await submit(bob, act.activity_id, 'a')).status, 201);
    assert.equal((await submit(bob, act.activity_id, 'b')).status, 409);
  });
  test('BR-04 / NR-05: point value must be a whole number >= 0', async () => {
    for (const bad of [-1, 2.5, 'abc']) {
      const r = await api('POST', '/point-rules', { token: ctx.admin, body: { activity_type: `bad-${RUN}-${bad}`, points_value: bad } });
      assert.equal(r.status, 422, `value ${bad}`);
      assert.equal(r.json.error.ruleId, 'BR-04');
    }
    const zero = await api('POST', '/point-rules', { token: ctx.admin, body: { activity_type: `zero-${RUN}`, points_value: 0 } });
    assert.equal(zero.status, 201);
  });
  test('zero-point activity can be approved but creates no ledger entry', async () => {
    const z = await newStudent('zero');
    const rule = (await api('GET', '/point-rules', { token: ctx.admin })).json.data.find((r) => r.activity_type === `zero-${RUN}`);
    const act = await newActivity(rule.rule_id);
    const sub = await submit(z, act.activity_id);
    const r = await review(sub.json.data.submission_id, 'APPROVE');
    assert.equal(r.status, 200);
    assert.equal(r.json.data.pointsCredited, 0);
    assert.equal((await api('GET', '/transactions/mine', { token: z.token })).json.data.length, 0);
  });
});

describe('BR-12 / NR-03 reward cost', () => {
  test('0, negative and fractional costs are blocked; 1 is accepted', async () => {
    for (const bad of [0, -5, 1.5]) {
      const r = await api('POST', '/rewards', { token: ctx.admin, body: { reward_name: `bad ${RUN} ${bad}`, required_points: bad, available_quantity: 1 } });
      assert.equal(r.status, 422, `cost ${bad}`);
      assert.equal(r.json.error.ruleId, 'BR-12');
    }
    assert.equal((await api('POST', '/rewards', { token: ctx.admin, body: { reward_name: `one ${RUN}`, required_points: 1, available_quantity: 1 } })).status, 201);
  });
  test('required reward fields are validated (NFR-05)', async () => {
    const r = await api('POST', '/rewards', { token: ctx.admin, body: { required_points: 10 } });
    assert.equal(r.status, 400);
  });
});

describe('FR-09, BR-05..BR-07, NR-04 redemption', () => {
  test('NR-04: one point below cost is blocked, exact balance leaves zero, ledger + stock updated', async () => {
    const s = await newStudent('nr04');
    await fund(s, 50);
    const tooDear = await newReward(51);
    const blocked = await redeem(s, tooDear.reward_id);
    assert.equal(blocked.status, 422);
    assert.equal(blocked.json.error.ruleId, 'BR-06');
    assert.equal(blocked.json.error.message, 'You do not have enough points to redeem this reward.');
    assert.equal(await balance(s), 50);                       // failed operation changed nothing (NFR-03)

    const exact = await newReward(50, { qty: 3 });
    const ok = await redeem(s, exact.reward_id);
    assert.equal(ok.status, 201);
    assert.equal(ok.json.data.balance, 0);
    assert.equal(await balance(s), 0);
    const rewards = (await api('GET', '/rewards', { token: s.token })).json.data;
    assert.equal(rewards.find((r) => r.reward_id === exact.reward_id).available_quantity, 2);
    const redemptions = (await api('GET', '/redemptions/mine', { token: s.token })).json.data;
    assert.equal(redemptions.length, 1);
    const hist = (await api('GET', '/transactions/mine', { token: s.token })).json.data;
    assert.ok(hist.some((t) => t.transaction_type === 'REDEEM' && t.points_change === -50));

    const cheap = await newReward(1);
    assert.equal((await redeem(s, cheap.reward_id)).status, 422);   // zero balance cannot redeem
  });
  test('higher balance: cost is subtracted', async () => {
    const s = await newStudent('hi');
    await fund(s, 130);
    const r = await newReward(100);
    assert.equal((await redeem(s, r.reward_id)).status, 201);
    assert.equal(await balance(s), 30);
  });
  test('BR-05: inactive and out-of-stock rewards are blocked', async () => {
    const s = await newStudent('br05');
    await fund(s, 500);
    const inactive = await newReward(10, { status: 'INACTIVE' });
    const soldOut = await newReward(10, { qty: 0 });
    for (const rw of [inactive, soldOut]) {
      const r = await redeem(s, rw.reward_id);
      assert.equal(r.status, 422);
      assert.equal(r.json.error.ruleId, 'BR-05');
    }
    assert.equal(await balance(s), 500);
    // FR-08: students only see ACTIVE rewards, with availability
    const list = (await api('GET', '/rewards', { token: s.token })).json.data;
    assert.equal(list.some((x) => x.reward_id === inactive.reward_id), false);
    assert.equal(list.find((x) => x.reward_id === soldOut.reward_id).availability, 'OUT_OF_STOCK');
  });
  test('idempotency: the same request key never debits twice', async () => {
    const s = await newStudent('idem');
    await fund(s, 100);
    const rw = await newReward(40);
    const k = key();
    const first = await redeem(s, rw.reward_id, k);
    const second = await redeem(s, rw.reward_id, k);
    assert.equal(first.status, 201);
    assert.equal(second.status, 200);
    assert.equal(second.json.data.idempotent, true);
    assert.equal(await balance(s), 60);
    assert.equal((await api('GET', '/redemptions/mine', { token: s.token })).json.data.length, 1);
  });
  test('Gate 2 B2.2: simultaneous redemptions cannot spend the same points twice', async () => {
    const s = await newStudent('race');
    await fund(s, 100);
    const rw = await newReward(100, { qty: 10 });
    const results = await Promise.all(Array.from({ length: 6 }, () => redeem(s, rw.reward_id)));
    const wins = results.filter((r) => r.status === 201).length;
    assert.equal(wins, 1, `expected exactly 1 success, got ${wins}`);
    assert.ok(results.filter((r) => r.status !== 201).every((r) => r.status === 422));
    assert.equal(await balance(s), 0);
    const stock = (await api('GET', '/rewards', { token: ctx.admin })).json.data.find((r) => r.reward_id === rw.reward_id).available_quantity;
    assert.equal(stock, 9);
  });
});

describe('FR-10 adjustments and BR-07', () => {
  test('adjustment is recorded; one that would make the balance negative is blocked', async () => {
    const s = await newStudent('adj');
    assert.equal((await fund(s, 30)).status, 201);
    const neg = await api('POST', '/transactions/adjust', { token: ctx.admin, body: { student_id: s.studentId, points_change: -31, description: 'too much' } });
    assert.equal(neg.status, 422);
    assert.equal(neg.json.error.ruleId, 'BR-07');
    assert.equal((await api('POST', '/transactions/adjust', { token: ctx.admin, body: { student_id: s.studentId, points_change: -30, description: 'exact' } })).status, 201);
    assert.equal(await balance(s), 0);
    const noReason = await api('POST', '/transactions/adjust', { token: ctx.admin, body: { student_id: s.studentId, points_change: 5 } });
    assert.equal(noReason.status, 400);
  });
});

describe('FR-12 soft rules BR-09 / BR-10 / BR-11 warn but never block', () => {
  test('BR-09 / NR-01: 500 -> no warning, 501 -> warning + open alert, award still credited', async () => {
    const s = await newStudent('br09');
    const at500 = await newActivity((await newRule(500)).rule_id);
    const r500 = await review((await submit(s, at500.activity_id, 'e')).json.data.submission_id, 'APPROVE');
    assert.equal(r500.status, 200);
    assert.equal((r500.json.warnings || []).some((w) => w.ruleId === 'BR-09'), false);

    const at501 = await newActivity((await newRule(501)).rule_id);
    const r501 = await review((await submit(s, at501.activity_id, 'e')).json.data.submission_id, 'APPROVE');
    assert.equal(r501.status, 200);
    assert.ok(r501.json.warnings.some((w) => w.ruleId === 'BR-09'));
    assert.equal(await balance(s), 1001);                       // warning did not block
    const alerts = (await api('GET', '/alerts?status=OPEN', { token: ctx.admin })).json.data;
    const mine = alerts.find((a) => a.rule_id === 'BR-09' && a.transaction_id === r501.json.data.transaction.transaction_id);
    assert.ok(mine);
    // administrator reviews the alert; no penalty is applied
    const rv = await api('POST', `/alerts/${mine.alert_id}/review`, { token: ctx.admin, body: { status: 'REVIEWED', note: 'Legitimate award' } });
    assert.equal(rv.status, 200);
    assert.equal(await balance(s), 1001);
    assert.equal((await api('POST', `/alerts/${mine.alert_id}/review`, { token: ctx.admin, body: { status: 'DISMISSED' } })).status, 409);
  });
  test('BR-11: missing evidence where expected warns (student at submit, admin at approval) but does not block', async () => {
    const s = await newStudent('br11');
    const act = await newActivity((await newRule(20, { evidence: true })).rule_id);
    const sub = await submit(s, act.activity_id, '');
    assert.equal(sub.status, 201);
    assert.ok(sub.json.warnings.some((w) => w.ruleId === 'BR-11'));
    const r = await review(sub.json.data.submission_id, 'APPROVE');
    assert.equal(r.status, 200);
    assert.ok(r.json.warnings.some((w) => w.ruleId === 'BR-11'));
    assert.equal(await balance(s), 20);
  });
  test('BR-10 / NR-02: 5 awards in 10 minutes -> no warning, 6th -> warning', async () => {
    const s = await newStudent('br10');
    const rule = await newRule(5);
    const flags = [];
    for (let i = 1; i <= 6; i++) {
      const act = await newActivity(rule.rule_id);
      const r = await review((await submit(s, act.activity_id, 'e')).json.data.submission_id, 'APPROVE');
      assert.equal(r.status, 200);
      flags.push((r.json.warnings || []).some((w) => w.ruleId === 'BR-10'));
    }
    assert.deepEqual(flags, [false, false, false, false, false, true]);
    assert.equal(await balance(s), 30);
  });
});

describe('FR-07 / FR-13 / NFR-03 wallet, history and ledger integrity', () => {
  test('balance equals the sum of all ledger entries; students see only their own history', async () => {
    const s = await newStudent('ledger');
    await fund(s, 200);
    const rw = await newReward(75);
    await redeem(s, rw.reward_id);
    const summary = (await api('GET', '/wallet', { token: s.token })).json.data;
    const hist = (await api('GET', '/transactions/mine', { token: s.token })).json.data;
    const sum = hist.reduce((a, t) => a + t.points_change, 0);
    assert.equal(summary.available_balance, sum);
    assert.equal(summary.available_balance, summary.total_earned + summary.net_adjustments - summary.total_redeemed);
    assert.equal(summary.available_balance, 125);
    assert.ok(hist.every((t) => t.balance_after !== undefined));

    const admin = (await api('GET', `/transactions?student_id=${s.studentId}`, { token: ctx.admin })).json.data;
    assert.equal(admin.length, hist.length);
    const other = (await api('GET', '/transactions/mine', { token: ctx.alice.token })).json.data;
    assert.equal(other.some((t) => hist.some((h) => h.transaction_id === t.transaction_id)), false);
  });
  test('admin dashboard and student list respond with data', async () => {
    const d = await api('GET', '/admin/dashboard', { token: ctx.admin });
    assert.equal(d.status, 200);
    assert.ok(d.json.data.points.awarded >= 0);
    const l = await api('GET', '/admin/students', { token: ctx.admin });
    assert.equal(l.status, 200);
    assert.ok(l.json.data.length >= 1);
  });
});
