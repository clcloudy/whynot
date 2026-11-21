import { Pool } from '@neondatabase/serverless';
import { createPostgresDb } from './database.mjs';

export function neonDb(pool) {
  return createPostgresDb(
    async (sql, params) => (await pool.query(sql, params)).rows,
    async work => {
      const client = await pool.connect();
      let failure;
      try {
        await client.query('BEGIN');
        const result = await work(async (sql, params) => (await client.query(sql, params)).rows);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        failure = error;
        try { await client.query('ROLLBACK'); } catch {}
        throw error;
      } finally {
        client.release(failure);
      }
    },
  );
}

export function connectNeon(connectionString) {
  const pool = new Pool({
    connectionString,
    max: 4,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 1000,
    query_timeout: 7000,
    statement_timeout: 5000,
    options: '-c lock_timeout=3000 -c idle_in_transaction_session_timeout=7000',
  });
  pool.on('error', () => console.error(JSON.stringify({ event: 'database_idle_error' })));
  return { db: neonDb(pool), close: () => pool.end() };
}
