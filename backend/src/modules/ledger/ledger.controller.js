import * as service from './ledger.service.js';
import { sendOk } from '../../utils/response.js';
import { parseId } from '../../utils/validators.js';

export const myWallet = async (req, res) => sendOk(res, await service.getWalletSummary(req.user.studentId));
export const studentWallet = async (req, res) =>
  sendOk(res, await service.getWalletSummary(parseId(req.params.studentId, 'Student')));
export const myTransactions = async (req, res) =>
  sendOk(res, await service.getStudentHistory(req.user.studentId, req.query));
export const allTransactions = async (req, res) => sendOk(res, await service.listAllTransactions(req.query));
export const adjust = async (req, res) =>
  sendOk(res, await service.adjustPoints(req.user.adminId, req.body), {
    status: 201,
    message: 'Adjustment recorded in the ledger.'
  });
