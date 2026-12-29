-- DentMatch KE PostgreSQL schema.
-- Safe to re-run: uses IF NOT EXISTS and duplicate_object guards.

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('dentist', 'clinic');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('Verified', 'Pending Manual Review', 'Unverified');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE availability_status AS ENUM ('Available', 'In Locum', 'Off-Duty');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE document_status AS ENUM ('Verified', 'Pending Review');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE position_type AS ENUM ('locum', 'permanent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE offer_status AS ENUM ('Pending', 'Accepted', 'Declined', 'Countered');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE escrow_status AS ENUM ('None', 'Holding', 'Released', 'Refunded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE mpesa_status AS ENUM ('Pending', 'Completed', 'Failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE kmpdc_status AS ENUM ('Active', 'Suspended', 'Pending Renewal');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE job_status AS ENUM ('Open', 'Paused', 'Filled', 'Closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE application_status AS ENUM ('Submitted', 'Shortlisted', 'Rejected', 'Withdrawn', 'Hired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE match_source AS ENUM ('deterministic', 'gemini');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE credential_status AS ENUM ('Verified', 'Pending Manual Review', 'Unverified', 'Rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  uid text NOT NULL UNIQUE,
  email text NOT NULL,
  display_name text,
  phone text,
  role user_role,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS kmpdc_registry (
  license_number text PRIMARY KEY,
  practitioner_name text NOT NULL,
  specialty text NOT NULL,
  qualifications text NOT NULL,
  registration_year text NOT NULL,
  status kmpdc_status NOT NULL DEFAULT 'Active',
  county text NOT NULL
);

CREATE TABLE IF NOT EXISTS dentists (
  id text PRIMARY KEY,
  user_id integer UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL DEFAULT '',
  specialty text NOT NULL,
  location text NOT NULL,
  experience text NOT NULL,
  expected_salary text NOT NULL,
  license text UNIQUE,
  rating real NOT NULL DEFAULT 5.0,
  avatar_initials text NOT NULL DEFAULT 'DR',
  is_verified boolean NOT NULL DEFAULT false,
  verification_status verification_status NOT NULL DEFAULT 'Unverified',
  is_visible boolean NOT NULL DEFAULT true,
  status availability_status NOT NULL DEFAULT 'Available',
  bio text NOT NULL DEFAULT '',
  education_degree text NOT NULL DEFAULT 'Bachelor of Dental Surgery (BDS)',
  education_school text NOT NULL DEFAULT 'University of Nairobi',
  education_year text NOT NULL DEFAULT '2024',
  history jsonb NOT NULL DEFAULT '[]'::jsonb,
  equipment jsonb NOT NULL DEFAULT '[]'::jsonb,
  locum_daily_rate integer NOT NULL DEFAULT 12000,
  permanent_monthly_rate integer NOT NULL DEFAULT 180000,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dentist_documents (
  id text PRIMARY KEY,
  dentist_id text NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL,
  size_bytes integer NOT NULL,
  status document_status NOT NULL DEFAULT 'Pending Review',
  uploaded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clinics (
  id text PRIMARY KEY,
  user_id integer UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  location text NOT NULL,
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  kmpdc text NOT NULL DEFAULT 'FAC-PENDING',
  chairs text NOT NULL DEFAULT '2 dental chairs',
  equipment jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS offers (
  id text PRIMARY KEY,
  dentist_id text NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  clinic_location text NOT NULL,
  role text NOT NULL,
  dates text NOT NULL,
  rate text NOT NULL,
  salary_value integer NOT NULL,
  position_type position_type NOT NULL,
  selected_days jsonb NOT NULL DEFAULT '[]'::jsonb,
  equipment jsonb NOT NULL DEFAULT '[]'::jsonb,
  status offer_status NOT NULL DEFAULT 'Pending',
  additional_notes text NOT NULL DEFAULT '',
  escrow_status escrow_status NOT NULL DEFAULT 'None',
  escrow_amount integer NOT NULL DEFAULT 0,
  mpesa_checkout_request_id text UNIQUE,
  mpesa_receipt_number text,
  counter_proposed_rate text,
  counter_proposed_days jsonb,
  counter_note text,
  counter_timestamp timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS offer_messages (
  id text PRIMARY KEY,
  offer_id text NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  sender_user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_name text NOT NULL,
  sender_role user_role NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mpesa_transactions (
  checkout_request_id text PRIMARY KEY,
  merchant_request_id text NOT NULL,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  phone text NOT NULL,
  amount integer NOT NULL,
  offer_id text REFERENCES offers(id) ON DELETE SET NULL,
  transaction_status mpesa_status NOT NULL DEFAULT 'Pending',
  mpesa_receipt_number text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credentials (
  id text PRIMARY KEY,
  dentist_id text NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
  license_number text NOT NULL,
  issuing_body text NOT NULL DEFAULT 'KMPDC',
  status credential_status NOT NULL DEFAULT 'Unverified',
  verified_at timestamptz,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS jobs (
  id text PRIMARY KEY,
  clinic_id text NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  title text NOT NULL,
  specialty text NOT NULL,
  location text NOT NULL,
  position_type position_type NOT NULL,
  salary_min integer NOT NULL,
  salary_max integer NOT NULL,
  equipment jsonb NOT NULL DEFAULT '[]'::jsonb,
  description text NOT NULL DEFAULT '',
  status job_status NOT NULL DEFAULT 'Open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS job_applications (
  id text PRIMARY KEY,
  job_id text NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  dentist_id text NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
  status application_status NOT NULL DEFAULT 'Submitted',
  cover_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id, dentist_id)
);

CREATE TABLE IF NOT EXISTS matches (
  id text PRIMARY KEY,
  job_id text NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  dentist_id text NOT NULL REFERENCES dentists(id) ON DELETE CASCADE,
  score real NOT NULL,
  rank integer NOT NULL,
  source match_source NOT NULL DEFAULT 'deterministic',
  rationale text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (job_id, dentist_id)
);

CREATE TABLE IF NOT EXISTS payment_events (
  id text PRIMARY KEY,
  checkout_request_id text NOT NULL REFERENCES mpesa_transactions(checkout_request_id) ON DELETE CASCADE,
  event_type text NOT NULL,
  payload_hash text NOT NULL UNIQUE,
  result_code integer,
  processed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id serial PRIMARY KEY,
  actor_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  metadata jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dentists_visible_specialty ON dentists (is_visible, specialty);
CREATE INDEX IF NOT EXISTS idx_dentists_location ON dentists (location);
CREATE INDEX IF NOT EXISTS idx_dentist_documents_dentist_id ON dentist_documents (dentist_id);
CREATE INDEX IF NOT EXISTS idx_offers_dentist_id ON offers (dentist_id);
CREATE INDEX IF NOT EXISTS idx_offers_clinic_id ON offers (clinic_id);
CREATE INDEX IF NOT EXISTS idx_offers_status ON offers (status);
CREATE INDEX IF NOT EXISTS idx_offer_messages_offer_id ON offer_messages (offer_id);
CREATE INDEX IF NOT EXISTS idx_mpesa_transactions_clinic_id ON mpesa_transactions (clinic_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_credentials_dentist_id ON credentials (dentist_id);
CREATE INDEX IF NOT EXISTS idx_credentials_license_number ON credentials (license_number);
CREATE INDEX IF NOT EXISTS idx_jobs_clinic_id ON jobs (clinic_id);
CREATE INDEX IF NOT EXISTS idx_jobs_status_specialty ON jobs (status, specialty);
CREATE INDEX IF NOT EXISTS idx_job_applications_job_id ON job_applications (job_id);
CREATE INDEX IF NOT EXISTS idx_job_applications_dentist_id ON job_applications (dentist_id);
CREATE INDEX IF NOT EXISTS idx_matches_job_id ON matches (job_id);
CREATE INDEX IF NOT EXISTS idx_matches_dentist_id ON matches (dentist_id);
CREATE INDEX IF NOT EXISTS idx_payment_events_checkout ON payment_events (checkout_request_id);
