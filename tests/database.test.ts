import 'dotenv/config';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import pg from 'pg';
import { migrate } from '../src/db/migrate.ts';
import { seedSyntheticData } from '../src/db/seed.ts';
import { getPool } from '../src/db/index.ts';

const databaseUrl = process.env['DATABASE_URL'];
const describeDb = databaseUrl ? describe : describe.skip;

async function asAppUser<T>(
  userId: number | null,
  role: string,
  fn: (client: pg.PoolClient) => Promise<T>
): Promise<T> {
  const pool = new pg.Pool({ connectionString: databaseUrl });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE dentmatch_app');
    await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [
      userId ? String(userId) : '',
    ]);
    await client.query(`SELECT set_config('app.current_role', $1, true)`, [role]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

describeDb('PostgreSQL marketplace schema', () => {
  before(async () => {
    const admin = new pg.Pool({ connectionString: databaseUrl });
    await admin.query('DROP SCHEMA public CASCADE');
    await admin.query('CREATE SCHEMA public');
    await admin.query('GRANT ALL ON SCHEMA public TO CURRENT_USER');
    await admin.query('GRANT ALL ON SCHEMA public TO public');
    await admin.end();

    await migrate();

    const setup = new pg.Pool({ connectionString: databaseUrl });
    await setup.query(`
      DO $$ BEGIN
        CREATE ROLE dentmatch_app LOGIN PASSWORD 'dentmatch_app' NOSUPERUSER;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;
    `);
    await setup.query('GRANT USAGE ON SCHEMA public TO dentmatch_app');
    await setup.query('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO dentmatch_app');
    await setup.query('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO dentmatch_app');
    await setup.end();

    await seedSyntheticData();
  });

  after(async () => {
    await getPool().end();
  });

  it('creates marketplace tables and synthetic seed rows', async () => {
    const pool = getPool();
    const tables = await pool.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename`
    );
    const names = tables.rows.map((row) => row.tablename);
    for (const required of [
      'users',
      'dentists',
      'clinics',
      'credentials',
      'jobs',
      'job_applications',
      'matches',
      'offers',
      'offer_messages',
      'mpesa_transactions',
      'payment_events',
      'audit_logs',
    ]) {
      assert.ok(names.includes(required), `missing table ${required}`);
    }

    const dentists = await pool.query(`SELECT name, license FROM dentists WHERE id = 'dentist-seed-1'`);
    assert.equal(dentists.rows[0]?.license, 'A4930');
    const jobs = await pool.query(`SELECT title FROM jobs WHERE id = 'job-seed-1'`);
    assert.equal(jobs.rows[0]?.title, 'Weekend locum dentist');
  });

  it('lets a clinic read open jobs and blocks another clinic from editing them', async () => {
    const pool = getPool();
    const clinicUser = await pool.query(`SELECT id FROM users WHERE uid = 'seed-clinic-uid'`);
    const clinicUserId = clinicUser.rows[0].id as number;

    const visible = await asAppUser(clinicUserId, 'clinic', async (client) => {
      const result = await client.query(`SELECT id FROM jobs WHERE id = 'job-seed-1'`);
      return result.rowCount;
    });
    assert.equal(visible, 1);

    const otherClinic = await pool.query(
      `INSERT INTO users (uid, email, display_name, role)
       VALUES ('seed-clinic-uid-2', 'clinic2.seed@example.test', 'Other Synthetic Clinic', 'clinic')
       ON CONFLICT (uid) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`
    );
    const otherClinicId = otherClinic.rows[0].id as number;
    await pool.query(
      `INSERT INTO clinics (id, user_id, name, location)
       VALUES ('clinic-seed-2', $1, 'Other Synthetic Clinic', 'Mombasa')
       ON CONFLICT (id) DO NOTHING`,
      [otherClinicId]
    );

    const updated = await asAppUser(otherClinicId, 'clinic', async (client) => {
      const result = await client.query(
        `UPDATE jobs SET title = 'Hijacked title' WHERE id = 'job-seed-1'`
      );
      return result.rowCount;
    });
    assert.equal(updated, 0);
  });

  it('hides another dentist application from a different dentist', async () => {
    const pool = getPool();
    const otherDentist = await pool.query(
      `INSERT INTO users (uid, email, display_name, role)
       VALUES ('seed-dentist-uid-2', 'dentist2.seed@example.test', 'Dr. Other Synthetic', 'dentist')
       ON CONFLICT (uid) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`
    );
    const otherDentistId = otherDentist.rows[0].id as number;
    await pool.query(
      `INSERT INTO dentists (
          id, user_id, name, specialty, location, experience, expected_salary, license
        ) VALUES (
          'dentist-seed-2', $1, 'Dr. Other Synthetic', 'Orthodontics', 'Mombasa',
          '3 Years', 'KSh 14k+ / day', 'B8304'
        )
        ON CONFLICT (id) DO NOTHING`,
      [otherDentistId]
    );

    const seen = await asAppUser(otherDentistId, 'dentist', async (client) => {
      const result = await client.query(`SELECT id FROM job_applications WHERE id = 'app-seed-1'`);
      return result.rowCount;
    });
    assert.equal(seen, 0);
  });
});
