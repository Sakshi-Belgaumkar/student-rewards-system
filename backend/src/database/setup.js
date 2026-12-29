// One-command database setup:  npm run db:setup   (add --reset to wipe and recreate, --no-seed to skip demo data)
import '../config/env.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { pool } from '../config/database.js';
import { runSeed } from './seed.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const flags = new Set(process.argv.slice(2));

async function ensureDatabase() {
  const target = new URL(process.env.DATABASE_URL);
  const dbName = decodeURIComponent(target.pathname.slice(1));
  if (!/^[A-Za-z0-9_]+$/.test(dbName)) {
    throw new Error('Database name in DATABASE_URL may only contain letters, digits and underscores.');
  }
  const maintenance = new URL(process.env.DATABASE_URL);
  maintenance.pathname = '/postgres';
  const client = new pg.Client({ connectionString: maintenance.toString() });
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (!rowCount) {
      await client.query(`CREATE DATABASE "${dbName}"`);
      console.log(`[setup] Created database "${dbName}".`);
    } else {
      console.log(`[setup] Database "${dbName}" already exists.`);
    }
  } finally {
    await client.end();
  }
}

try {
  await ensureDatabase();
  if (flags.has('--reset')) {
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    console.log('[setup] Existing tables dropped.');
  }
  await pool.query(fs.readFileSync(path.join(here, 'schema.sql'), 'utf8'));
  console.log('[setup] Schema created.');
  if (!flags.has('--no-seed')) await runSeed();
  console.log('[setup] Done. Start the API with: npm run dev');
} catch (err) {
  console.error(
    `\n[setup] FAILED: ${err.message}\n` +
      `        Make sure PostgreSQL is running and DATABASE_URL in backend/.env has the right user and password.\n`
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
