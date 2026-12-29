import * as s from './admin.service.js';
import { sendOk } from '../../utils/response.js';

export const dashboard = async (_req, res) => sendOk(res, await s.getDashboard());
export const students = async (_req, res) => sendOk(res, await s.listStudents());
export const setStatus = async (req, res) =>
  sendOk(res, await s.setStudentStatus(req.params.studentId, req.body), { message: 'Account status updated.' });
