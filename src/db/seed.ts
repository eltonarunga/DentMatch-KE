import 'dotenv/config';
import { getPool } from './index.ts';

const SYNTHETIC_KMPDC = [
  ['A4930', 'Dr. Amina Synthetic', 'General Dentistry', 'BDS', '2018', 'Nairobi'],
  ['B8304', 'Dr. Brian Synthetic', 'Orthodontics', 'BDS, MDS', '2016', 'Mombasa'],
  ['C5921', 'Dr. Cynthia Synthetic', 'Oral Surgery', 'BDS', '2019', 'Kisumu'],
  ['D1042', 'Dr. Daniel Synthetic', 'Pediatric Dentistry', 'BDS', '2020', 'Nakuru'],
  ['E7719', 'Dr. Esther Synthetic', 'Periodontics', 'BDS, MDS', '2015', 'Eldoret'],
] as const;

export async function seedSyntheticData(): Promise<void> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_user_id', '', true)`);
    await client.query(`SELECT set_config('app.current_role', 'anon', true)`);

    for (const [license, name, specialty, qualifications, year, county] of SYNTHETIC_KMPDC) {
      await client.query(
        `INSERT INTO kmpdc_registry
          (license_number, practitioner_name, specialty, qualifications, registration_year, status, county)
         VALUES ($1, $2, $3, $4, $5, 'Active', $6)
         ON CONFLICT (license_number) DO NOTHING`,
        [license, name, specialty, qualifications, year, county]
      );
    }

    const dentistUser = await client.query(
      `INSERT INTO users (uid, email, display_name, phone, role)
       VALUES ('seed-dentist-uid', 'dentist.seed@example.test', 'Dr. Amina Synthetic', '+254712000001', 'dentist')
       ON CONFLICT (uid) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`
    );
    const clinicUser = await client.query(
      `INSERT INTO users (uid, email, display_name, phone, role)
       VALUES ('seed-clinic-uid', 'clinic.seed@example.test', 'Synthetic Smile Clinic', '+254712000002', 'clinic')
       ON CONFLICT (uid) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`
    );

    const dentistUserId = dentistUser.rows[0].id as number;
    const clinicUserId = clinicUser.rows[0].id as number;

    await client.query(
      `INSERT INTO dentists (
          id, user_id, name, phone, specialty, location, experience, expected_salary, license,
          is_verified, verification_status, bio, equipment, locum_daily_rate, permanent_monthly_rate
        ) VALUES (
          'dentist-seed-1', $1, 'Dr. Amina Synthetic', '+254712000001', 'General Dentistry', 'Nairobi',
          '6 Years', 'KSh 15k+ / day', 'A4930', true, 'Verified',
          'Synthetic dentist profile for local development.',
          '["Digital X-Ray (RVG)", "Class B Autoclave"]'::jsonb, 15000, 240000
        )
        ON CONFLICT (id) DO NOTHING`,
      [dentistUserId]
    );

    await client.query(
      `INSERT INTO clinics (id, user_id, name, location, phone, email, kmpdc, chairs, equipment, is_verified)
       VALUES (
         'clinic-seed-1', $1, 'Synthetic Smile Clinic', 'Nairobi', '+254712000002',
         'clinic.seed@example.test', 'FAC-SEED-1', '3 dental chairs',
         '["Digital X-Ray (RVG)", "CBCT"]'::jsonb, true
       )
       ON CONFLICT (id) DO NOTHING`,
      [clinicUserId]
    );

    await client.query(
      `INSERT INTO credentials (id, dentist_id, license_number, status, verified_at, notes)
       VALUES ('cred-seed-1', 'dentist-seed-1', 'A4930', 'Verified', now(), 'Synthetic KMPDC match')
       ON CONFLICT (id) DO NOTHING`
    );

    await client.query(
      `INSERT INTO jobs (
          id, clinic_id, title, specialty, location, position_type, salary_min, salary_max,
          equipment, description, status
        ) VALUES (
          'job-seed-1', 'clinic-seed-1', 'Weekend locum dentist', 'General Dentistry', 'Nairobi',
          'locum', 14000, 18000, '["Digital X-Ray (RVG)"]'::jsonb,
          'Synthetic weekend locum opening for matching tests.', 'Open'
        )
        ON CONFLICT (id) DO NOTHING`
    );

    await client.query(
      `INSERT INTO job_applications (id, job_id, dentist_id, status, cover_note)
       VALUES ('app-seed-1', 'job-seed-1', 'dentist-seed-1', 'Submitted', 'Synthetic application')
       ON CONFLICT (id) DO NOTHING`
    );

    await client.query(
      `INSERT INTO matches (id, job_id, dentist_id, score, rank, source, rationale)
       VALUES ('match-seed-1', 'job-seed-1', 'dentist-seed-1', 0.92, 1, 'deterministic', 'Specialty and county match')
       ON CONFLICT (id) DO NOTHING`
    );

    await client.query('COMMIT');
    console.log('[DentMatch DB] Synthetic seed data applied.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

const isDirectRun = process.argv[1]?.includes('seed.ts');
if (isDirectRun) {
  seedSyntheticData()
    .then(async () => {
      await getPool().end();
    })
    .catch(async (err) => {
      console.error('[DentMatch DB] Seed failed:', err);
      await getPool().end();
      process.exit(1);
    });
}
