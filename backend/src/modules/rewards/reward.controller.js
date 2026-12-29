import * as rewards from './reward.service.js';
import * as redemption from './redemption.service.js';
import { sendOk } from '../../utils/response.js';

export const list = async (req, res) => sendOk(res, await rewards.listRewards(req.user.role));
export const create = async (req, res) =>
  sendOk(res, await rewards.createReward(req.body), { status: 201, message: 'Reward created.' });
export const update = async (req, res) =>
  sendOk(res, await rewards.updateReward(req.params.id, req.body), { message: 'Reward updated.' });

export const redeem = async (req, res) => {
  const result = await redemption.redeemReward({
    studentId: req.user.studentId,
    rewardId: req.params.id,
    requestKey: req.body && req.body.request_key
  });
  sendOk(res, result, {
    status: result.idempotent ? 200 : 201,
    message: result.idempotent ? 'This redemption was already completed.' : 'Reward redeemed successfully.'
  });
};

export const myRedemptions = async (req, res) => sendOk(res, await redemption.listMyRedemptions(req.user.studentId));
export const allRedemptions = async (req, res) => sendOk(res, await redemption.listAllRedemptions(req.query));
