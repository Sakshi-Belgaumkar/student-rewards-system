import { Router } from 'express';
import * as c from './reward.controller.js';
import { authenticate, adminOnly, studentOnly } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/errors.js';

export const rewardRouter = Router();
rewardRouter.use(authenticate);
rewardRouter.get('/', asyncHandler(c.list));
rewardRouter.post('/', adminOnly, asyncHandler(c.create));
rewardRouter.put('/:id', adminOnly, asyncHandler(c.update));
rewardRouter.post('/:id/redeem', studentOnly, asyncHandler(c.redeem));

export const redemptionRouter = Router();
redemptionRouter.use(authenticate);
redemptionRouter.get('/mine', studentOnly, asyncHandler(c.myRedemptions));
redemptionRouter.get('/', adminOnly, asyncHandler(c.allRedemptions));
