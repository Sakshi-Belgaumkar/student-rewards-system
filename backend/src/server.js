import { env } from './config/env.js';
import { pool } from './config/database.js';
import { createApp } from './app.js';

const app = createApp();

try {
  await pool.query('SELECT 1');
  console.log('[db] Connected to PostgreSQL.');
} catch (err) {
  console.error(
    `[db] Could not connect to PostgreSQL: ${err.message}\n` +
      `     Check that PostgreSQL is running and DATABASE_URL in backend/.env is correct,\n` +
      `     then run "npm run db:setup" once to create the tables.`
  );
  process.exit(1);
}

const server = app.listen(env.port, () => console.log(`[server] API running on http://localhost:${env.port}`));

const shutdown = () => {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
