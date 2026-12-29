import { Router } from 'express';
import * as c from './anomaly.controller.js';
import { authenticate, adminOnly } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/errors.js';

const router = Router();
router.use(authenticate, adminOnly);
router.get('/', asyncHandler(c.list));
router.post('/:id/review', asyncHandler(c.review));
export default router;
