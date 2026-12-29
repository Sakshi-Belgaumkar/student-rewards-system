// Anomaly-detection supporting component (Gate 2 A1, "Supporting component").
// Implements the SOFT rules BR-09, BR-10, BR-11 as a rule/threshold based monitor.
// It only CREATES ALERTS for human review: it never blocks, penalises or reverses anything (FR-12).
import { pool } from '../../config/database.js';
import * as ledgerRepo from '../ledger/ledger.repository.js';
import * as repo from './anomaly.repository.js';
import { evaluateAwardWarnings } from '../../rules/ruleEngine.js';
import { ALERT_TYPES } from '../../rules/ruleRegister.js';
import { RULE_CONFIG } from '../../config/rulesConfig.js';
import { conflict, notFound } from '../../utils/errors.js';
import { parseId, parseEnum, optString, parsePaging } from '../../utils/validators.js';

/**
 * Ledger -> Anomaly interface (Gate 2 A3). Called AFTER the ledger transaction has committed.
 * `context` may carry { evidenceExpected, evidenceNote } for rule BR-11.
 * Returns { warnings, alerts }. Never throws: if analysis fails the valid ledger entry is kept (Gate 2 B2.1).
 */
export async function analyseTransaction(txn, context = {}) {
  try {
    if (!txn || txn.transaction_type !== 'EARN') return { warnings: [], alerts: [] };

    const recentAwardCount = await ledgerRepo.countEarnsInWindow(
      pool, txn.student_id, txn.transaction_id, RULE_CONFIG.REPEAT_AWARD_WINDOW_MINUTES
    );
    const warnings = evaluateAwardWarnings({
      points: txn.points_change,
      recentAwardCount,
      evidenceExpected: context.evidenceExpected,
      evidenceNote: context.evidenceNote
    });

    const alerts = [];
    for (const w of warnings) {
      const alert = await repo.insertAlert(pool, {
        transaction_id: txn.transaction_id,
        rule_id: w.ruleId,
        alert_type: ALERT_TYPES[w.ruleId],
        message: w.message
      });
      if (alert) alerts.push(alert);
    }
    return { warnings, alerts };
  } catch (err) {
    console.error('[anomaly] Analysis failed (ledger entry kept):', err.message);
    return { warnings: [], alerts: [], failed: true };
  }
}

export async function listAlerts(q) {
  const status = q.status ? parseEnum(q.status, 'Status', ['OPEN', 'REVIEWED', 'DISMISSED']) : null;
  return repo.listAlerts(pool, { status, ...parsePaging(q) });
}

/** Administrator resolves an alert. Only an OPEN alert can be reviewed; no automatic penalty is applied. */
export async function reviewAlert(adminId, alertIdRaw, body = {}) {
  const alertId = parseId(alertIdRaw, 'Alert');
  const status = parseEnum(body.status, 'Status', ['REVIEWED', 'DISMISSED']);
  const note = optString(body.note, 'Note', { max: 500 });
  const updated = await repo.reviewAlert(pool, { alertId, status, adminId, note });
  if (updated) return updated;
  if (!(await repo.getAlert(pool, alertId))) throw notFound('Alert not found.');
  throw conflict('This alert has already been reviewed.');
}
