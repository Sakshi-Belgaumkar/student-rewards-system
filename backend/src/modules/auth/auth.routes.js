// import { Router } from 'express';
// import * as c from './auth.controller.js';
// import { authenticate } from '../../middleware/auth.js';
// import { asyncHandler } from '../../utils/errors.js';

// const router = Router();
// router.post('/register', asyncHandler(c.register));
// router.post('/login', asyncHandler(c.login));
// router.get('/me', authenticate, asyncHandler(c.me));
// export default router;

import { Router } from 'express';
import * as c from './auth.controller.js';
import { authenticate } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/errors.js';

const router = Router();

router.post('/register', asyncHandler(c.register));
router.post('/login', asyncHandler(c.login));

router.get('/me', authenticate, asyncHandler(c.me));

// Profile management
router.patch('/profile', authenticate, asyncHandler(c.updateProfile));
router.patch('/password', authenticate, asyncHandler(c.changePassword));

export default router;