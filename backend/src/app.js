import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { query } from './config/database.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import { activityRouter, pointRuleRouter } from './modules/activities/activity.routes.js';
import { walletRouter, transactionRouter } from './modules/ledger/ledger.routes.js';
import { rewardRouter, redemptionRouter } from './modules/rewards/reward.routes.js';
import alertRoutes from './modules/anomaly/anomaly.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: env.clientOrigin }));
  app.use(express.json({ limit: '100kb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });

  app.get('/api/health', async (_req, res) => {
    try {
      await query('SELECT 1');
      res.json({ success: true, data: { status: 'ok', database: 'connected' } });
    } catch {
      res.status(503).json({ success: false, error: { code: 'DB_UNAVAILABLE', message: 'Database is not reachable.' } });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/activities', activityRouter);
  app.use('/api/point-rules', pointRuleRouter);
  app.use('/api/wallet', walletRouter);
  app.use('/api/transactions', transactionRouter);
  app.use('/api/rewards', rewardRouter);
  app.use('/api/redemptions', redemptionRouter);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
