import { Router } from 'express';
import * as c from './activity.controller.js';
import { authenticate, adminOnly, studentOnly } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/errors.js';

export const activityRouter = Router();
activityRouter.use(authenticate);
activityRouter.get('/', asyncHandler(c.listActivities));
// submissions - declared before '/:id' so they are not captured by it
activityRouter.get('/submissions/mine', studentOnly, asyncHandler(c.mine));
activityRouter.get('/submissions', adminOnly, asyncHandler(c.listSubmissions));
activityRouter.post('/submissions', studentOnly, asyncHandler(c.submit));
activityRouter.post('/submissions/:id/review', adminOnly, asyncHandler(c.review));
// activity management
activityRouter.post('/', adminOnly, asyncHandler(c.createActivity));
activityRouter.put('/:id', adminOnly, asyncHandler(c.updateActivity));
activityRouter.delete('/:id', adminOnly, asyncHandler(c.deleteActivity));

export const pointRuleRouter = Router();
pointRuleRouter.use(authenticate, adminOnly);
pointRuleRouter.get('/', asyncHandler(c.listRules));
pointRuleRouter.post('/', asyncHandler(c.createRule));
pointRuleRouter.put('/:id', asyncHandler(c.updateRule));
