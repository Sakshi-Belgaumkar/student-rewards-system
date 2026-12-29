import { Router } from 'express';
import * as c from './ledger.controller.js';
import { authenticate, adminOnly, studentOnly } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/errors.js';

export const walletRouter = Router();
walletRouter.use(authenticate);
walletRouter.get('/', studentOnly, asyncHandler(c.myWallet));
walletRouter.get('/:studentId', adminOnly, asyncHandler(c.studentWallet));

export const transactionRouter = Router();
transactionRouter.use(authenticate);
transactionRouter.get('/mine', studentOnly, asyncHandler(c.myTransactions));
transactionRouter.get('/', adminOnly, asyncHandler(c.allTransactions));
transactionRouter.post('/adjust', adminOnly, asyncHandler(c.adjust));
