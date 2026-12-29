import type { PoolClient } from 'pg';
import { getPool } from './index.ts';

export interface DbSessionContext {
  userId?: number | null;
  role?: 'dentist' | 'clinic' | 'anon' | null;
}

export async function withDbSession<T>(
  context: DbSessionContext,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [
      context.userId ? String(context.userId) : '',
    ]);
    await client.query(`SELECT set_config('app.current_role', $1, true)`, [
      context.role || 'anon',
    ]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
