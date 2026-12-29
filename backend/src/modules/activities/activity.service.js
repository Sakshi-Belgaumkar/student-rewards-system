// Activity Management engine (Gate 2 A1.1): activities, point rules, submissions and verification.
import { pool, withTransaction } from '../../config/database.js';
import * as repo from './activity.repository.js';
import * as ledgerService from '../ledger/ledger.service.js';
import { analyseTransaction } from '../anomaly/anomaly.service.js';
import { badRequest, conflict, notFound, ruleViolation } from '../../utils/errors.js';
import { reqString, optString, parseId, parseDate, parseEnum, parsePaging, isBlank } from '../../utils/validators.js';
import { validatePointValue, checkEvidence, buildViolation } from '../../rules/ruleEngine.js';
import { MAX_POINTS } from '../../config/rulesConfig.js';

const toBool = (v, fallback) => {
  if (v === undefined || v === null || v === '') return fallback;
  if (v === true || v === 'true') return true;
  if (v === false || v === 'false') return false;
  throw badRequest('Invalid true/false value.');
};

/* ===================== POINT RULES (FR-06, FR-11) ===================== */

function parseRuleBody(body = {}) {
  const activity_type = reqString(body.activity_type, 'Activity type', { max: 60 });
  const raw = typeof body.points_value === 'string' ? body.points_value.trim() : body.points_value;
  const violations = validatePointValue(raw);
  if (violations.length) throw ruleViolation(violations);                  // BR-04
  const points_value = Number(String(raw));
  if (points_value > MAX_POINTS) throw badRequest(`Point value must not exceed ${MAX_POINTS.toLocaleString('en-US')}.`);
  return {
    activity_type,
    points_value,
    evidence_expected: toBool(body.evidence_expected, false),
    is_active: toBool(body.is_active, true)
  };
}

export const listPointRules = () => repo.listRules(pool);

export async function createPointRule(body) {
  return repo.insertRule(pool, parseRuleBody(body));
}

export async function updatePointRule(idRaw, body) {
  const id = parseId(idRaw, 'Rule');
  const data = parseRuleBody(body);
  return withTransaction(async (client) => {
    const updated = await repo.updateRule(client, id, data);
    if (!updated) throw notFound('Point rule not found.');
    await repo.syncActivityType(client, id, data.activity_type);
    return updated;
  });
}

/* ===================== ACTIVITIES (FR-11) ===================== */

async function parseActivityBody(body = {}) {
  const activity_name = reqString(body.activity_name, 'Activity name', { max: 150 });
  const activity_date = parseDate(body.activity_date, 'Activity date');
  const description = optString(body.description, 'Description', { max: 1000 });
  const rule_id = parseId(body.rule_id, 'Point rule');
  const rule = await repo.getRule(pool, rule_id);
  if (!rule) throw badRequest('Selected point rule does not exist.');
  if (!rule.is_active) throw badRequest('Selected point rule is inactive.');
  return { activity_name, activity_date, description, rule_id, activity_type: rule.activity_type };
}

export const listActivities = () => repo.listActivities(pool);

export async function createActivity(adminId, body) {
  const data = await parseActivityBody(body);
  const id = await repo.insertActivity(pool, { ...data, created_by: adminId });
  return repo.getActivity(pool, id);
}

export async function updateActivity(idRaw, body) {
  const id = parseId(idRaw, 'Activity');
  const data = await parseActivityBody(body);
  if (!(await repo.updateActivity(pool, id, data))) throw notFound('Activity not found.');
  return repo.getActivity(pool, id);
}

export async function deleteActivity(idRaw) {
  const id = parseId(idRaw, 'Activity');
  try {
    if (!(await repo.deleteActivity(pool, id))) throw notFound('Activity not found.');
  } catch (err) {
    if (err.code === '23503') throw conflict('This activity already has submissions and cannot be deleted.');
    throw err;
  }
  return { deleted: true };
}

/* ===================== SUBMISSIONS (FR-04, FR-05) ===================== */

/** FR-04: students submit evidence for an activity; status starts as PENDING. */
export async function submitActivity(studentId, body = {}) {
  if (isBlank(body.activity_id)) throw ruleViolation(buildViolation('BR-02'));   // BR-02
  const activityId = parseId(body.activity_id, 'Activity');
  const evidenceNote = optString(body.evidence_note, 'Supporting details', { max: 1000 });

  const activity = await repo.getActivity(pool, activityId);
  if (!activity) throw notFound('Activity not found.');
  if (!activity.rule_active) throw badRequest('Submissions are closed for this type of activity.');

  const id = await repo.insertSubmission(pool, { student_id: studentId, activity_id: activityId, evidence_note: evidenceNote });
  const submission = await repo.getSubmission(pool, id);
  const warnings = checkEvidence({ evidenceExpected: activity.evidence_expected, evidenceNote });  // BR-11 (soft)
  return { submission, warnings };
}

export const listMySubmissions = (studentId) => repo.listByStudent(pool, studentId);

export async function listSubmissions(q) {
  const status = q.status ? parseEnum(q.status, 'Status', ['PENDING', 'APPROVED', 'REJECTED']) : null;
  const rows = await repo.listAllSubmissions(pool, { status, ...parsePaging(q) });
  return rows.map((r) => ({
    ...r,
    evidence_missing: r.status === 'PENDING' &&
      checkEvidence({ evidenceExpected: r.evidence_expected, evidenceNote: r.evidence_note }).length > 0
  }));
}

/**
 * FR-05 + FR-06: approve or reject a PENDING submission.
 * Approval and the EARN ledger entry share ONE database transaction (Gate 2 B2.1):
 * if the ledger write fails everything rolls back and the submission stays PENDING.
 */
export async function reviewSubmission(adminId, idRaw, body = {}) {
  const id = parseId(idRaw, 'Submission');
  const decision = parseEnum(body.decision, 'Decision', ['APPROVE', 'REJECT']);
  const note = optString(body.note, 'Review note', { max: 500 });

  const outcome = await withTransaction(async (client) => {
    const locked = await repo.lockSubmission(client, id);
    if (!locked) throw notFound('Submission not found.');
    if (locked.status !== 'PENDING') throw conflict('This submission has already been processed.');

    if (decision === 'REJECT') {
      await repo.setSubmissionDecision(client, { id, status: 'REJECTED', adminId, note });
      return { status: 'REJECTED', award: null };
    }
    await repo.setSubmissionDecision(client, { id, status: 'APPROVED', adminId, note });
    const award = await ledgerService.awardPoints(client, { submissionId: id, approvedBy: adminId });
    return { status: 'APPROVED', award };
  });

  const submission = await repo.getSubmission(pool, id);
  let warnings = [];
  let transaction = null;
  let pointsCredited = 0;
  let balance = null;

  if (outcome.award) {
    ({ transaction, pointsCredited, balance } = outcome.award);
    const ctx = outcome.award.context;
    const evidence = { evidenceExpected: ctx.evidence_expected, evidenceNote: ctx.evidence_note };
    if (transaction) {
      warnings = (await analyseTransaction(transaction, evidence)).warnings;   // soft rules -> alerts
    } else {
      warnings = checkEvidence(evidence);                                      // no ledger row to attach an alert to
    }
  }
  return { submission, pointsCredited, transaction, balance, warnings };
}
