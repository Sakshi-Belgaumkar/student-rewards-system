import { Router } from 'express';
import * as c from './admin.controller.js';
import { authenticate, adminOnly } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/errors.js';

const router = Router();
router.use(authenticate, adminOnly);
router.get('/dashboard', asyncHandler(c.dashboard));
router.get('/students', asyncHandler(c.students));
router.patch('/students/:studentId/status', asyncHandler(c.setStatus));
export default router;
