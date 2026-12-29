import * as s from './activity.service.js';
import { sendOk } from '../../utils/response.js';

/* point rules */
export const listRules = async (_req, res) => sendOk(res, await s.listPointRules());
export const createRule = async (req, res) =>
  sendOk(res, await s.createPointRule(req.body), { status: 201, message: 'Point rule created.' });
export const updateRule = async (req, res) =>
  sendOk(res, await s.updatePointRule(req.params.id, req.body), { message: 'Point rule updated.' });

/* activities */
export const listActivities = async (_req, res) => sendOk(res, await s.listActivities());
export const createActivity = async (req, res) =>
  sendOk(res, await s.createActivity(req.user.adminId, req.body), { status: 201, message: 'Activity created.' });
export const updateActivity = async (req, res) =>
  sendOk(res, await s.updateActivity(req.params.id, req.body), { message: 'Activity updated.' });
export const deleteActivity = async (req, res) =>
  sendOk(res, await s.deleteActivity(req.params.id), { message: 'Activity deleted.' });

/* submissions */
export const submit = async (req, res) => {
  const { submission, warnings } = await s.submitActivity(req.user.studentId, req.body);
  sendOk(res, submission, { status: 201, message: 'Activity submitted for verification.', warnings });
};
export const mine = async (req, res) => sendOk(res, await s.listMySubmissions(req.user.studentId));
export const listSubmissions = async (req, res) => sendOk(res, await s.listSubmissions(req.query));
export const review = async (req, res) => {
  const result = await s.reviewSubmission(req.user.adminId, req.params.id, req.body);
  const msg = result.submission.status === 'APPROVED'
    ? (result.pointsCredited > 0 ? `Approved. ${result.pointsCredited} points credited.` : 'Approved. This activity type awards 0 points.')
    : 'Submission rejected. No points were awarded.';
  sendOk(res, result, { message: msg, warnings: result.warnings });
};
