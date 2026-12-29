import * as service from './anomaly.service.js';
import { sendOk } from '../../utils/response.js';

export const list = async (req, res) => sendOk(res, await service.listAlerts(req.query));
export const review = async (req, res) =>
  sendOk(res, await service.reviewAlert(req.user.adminId, req.params.id, req.body), { message: 'Alert updated.' });
