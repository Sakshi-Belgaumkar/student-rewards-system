import pg from 'pg';
import { env } from './env.js';

// DATE columns -> plain 'YYYY-MM-DD' strings (avoids timezone shifts); BIGINT -> number.
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(20, (v) => parseInt(v, 10));

export const pool = new pg.Pool({ connectionString: env.databaseUrl, max: 10 });

pool.on('error', (err) => console.error('[db] Unexpected idle-client error:', err.message));

export const query = (text, params) => pool.query(text, params);

/**
 * Runs `work(client)` inside ONE database transaction.
 * COMMIT if it resolves, ROLLBACK if it throws (transaction boundaries from Gate 2, B2).
 */
export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('[db] Rollback failed:', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}
