-- Row Level Security for DentMatch KE.
-- The API sets:
--   SET LOCAL app.current_user_id = '<users.id>'
--   SET LOCAL app.current_role = 'dentist' | 'clinic' | 'anon'
-- Table owners bypass RLS unless FORCE ROW LEVEL SECURITY is set.

CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS integer
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::integer;
$$;

CREATE OR REPLACE FUNCTION app_current_role() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('app.current_role', true), ''), 'anon');
$$;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
ALTER TABLE dentists ENABLE ROW LEVEL SECURITY;
ALTER TABLE dentists FORCE ROW LEVEL SECURITY;
ALTER TABLE dentist_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE dentist_documents FORCE ROW LEVEL SECURITY;
ALTER TABLE clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinics FORCE ROW LEVEL SECURITY;
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE offers FORCE ROW LEVEL SECURITY;
ALTER TABLE offer_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE offer_messages FORCE ROW LEVEL SECURITY;
ALTER TABLE mpesa_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE mpesa_transactions FORCE ROW LEVEL SECURITY;
ALTER TABLE credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs FORCE ROW LEVEL SECURITY;
ALTER TABLE job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_applications FORCE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches FORCE ROW LEVEL SECURITY;
ALTER TABLE payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_events FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE kmpdc_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE kmpdc_registry FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_self ON users;
CREATE POLICY users_self ON users
  FOR ALL
  USING (id = app_current_user_id())
  WITH CHECK (id = app_current_user_id());

DROP POLICY IF EXISTS kmpdc_read ON kmpdc_registry;
CREATE POLICY kmpdc_read ON kmpdc_registry
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS dentists_read ON dentists;
CREATE POLICY dentists_read ON dentists
  FOR SELECT
  USING (is_visible = true OR user_id = app_current_user_id());

DROP POLICY IF EXISTS dentists_write_own ON dentists;
CREATE POLICY dentists_write_own ON dentists
  FOR ALL
  USING (user_id = app_current_user_id())
  WITH CHECK (user_id = app_current_user_id());

DROP POLICY IF EXISTS dentist_documents_own ON dentist_documents;
CREATE POLICY dentist_documents_own ON dentist_documents
  FOR ALL
  USING (
    dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id())
  )
  WITH CHECK (
    dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id())
  );

DROP POLICY IF EXISTS clinics_read ON clinics;
CREATE POLICY clinics_read ON clinics
  FOR SELECT
  USING (
    user_id = app_current_user_id()
    OR app_current_role() IN ('dentist', 'clinic')
  );

DROP POLICY IF EXISTS clinics_write_own ON clinics;
CREATE POLICY clinics_write_own ON clinics
  FOR ALL
  USING (user_id = app_current_user_id())
  WITH CHECK (user_id = app_current_user_id());

DROP POLICY IF EXISTS jobs_read_open ON jobs;
CREATE POLICY jobs_read_open ON jobs
  FOR SELECT
  USING (
    status = 'Open'
    OR clinic_id IN (SELECT id FROM clinics WHERE user_id = app_current_user_id())
  );

DROP POLICY IF EXISTS jobs_write_own ON jobs;
CREATE POLICY jobs_write_own ON jobs
  FOR ALL
  USING (clinic_id IN (SELECT id FROM clinics WHERE user_id = app_current_user_id()))
  WITH CHECK (clinic_id IN (SELECT id FROM clinics WHERE user_id = app_current_user_id()));

DROP POLICY IF EXISTS applications_participant ON job_applications;
CREATE POLICY applications_participant ON job_applications
  FOR ALL
  USING (
    dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id())
    OR job_id IN (
      SELECT j.id FROM jobs j
      JOIN clinics c ON c.id = j.clinic_id
      WHERE c.user_id = app_current_user_id()
    )
  )
  WITH CHECK (
    dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id())
    OR job_id IN (
      SELECT j.id FROM jobs j
      JOIN clinics c ON c.id = j.clinic_id
      WHERE c.user_id = app_current_user_id()
    )
  );

DROP POLICY IF EXISTS matches_participant ON matches;
CREATE POLICY matches_participant ON matches
  FOR SELECT
  USING (
    dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id())
    OR job_id IN (
      SELECT j.id FROM jobs j
      JOIN clinics c ON c.id = j.clinic_id
      WHERE c.user_id = app_current_user_id()
    )
  );

DROP POLICY IF EXISTS offers_participant ON offers;
CREATE POLICY offers_participant ON offers
  FOR ALL
  USING (
    dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id())
    OR clinic_id IN (SELECT id FROM clinics WHERE user_id = app_current_user_id())
  )
  WITH CHECK (
    dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id())
    OR clinic_id IN (SELECT id FROM clinics WHERE user_id = app_current_user_id())
  );

DROP POLICY IF EXISTS messages_participant ON offer_messages;
CREATE POLICY messages_participant ON offer_messages
  FOR ALL
  USING (
    offer_id IN (
      SELECT o.id FROM offers o
      WHERE o.dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id())
         OR o.clinic_id IN (SELECT id FROM clinics WHERE user_id = app_current_user_id())
    )
  )
  WITH CHECK (
    sender_user_id = app_current_user_id()
    AND offer_id IN (
      SELECT o.id FROM offers o
      WHERE o.dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id())
         OR o.clinic_id IN (SELECT id FROM clinics WHERE user_id = app_current_user_id())
    )
  );

DROP POLICY IF EXISTS mpesa_clinic_owner ON mpesa_transactions;
CREATE POLICY mpesa_clinic_owner ON mpesa_transactions
  FOR ALL
  USING (clinic_id IN (SELECT id FROM clinics WHERE user_id = app_current_user_id()))
  WITH CHECK (clinic_id IN (SELECT id FROM clinics WHERE user_id = app_current_user_id()));

DROP POLICY IF EXISTS credentials_own_or_verified ON credentials;
CREATE POLICY credentials_own_or_verified ON credentials
  FOR SELECT
  USING (
    status = 'Verified'
    OR dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id())
  );

DROP POLICY IF EXISTS credentials_own_write ON credentials;
CREATE POLICY credentials_own_write ON credentials
  FOR ALL
  USING (dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id()))
  WITH CHECK (dentist_id IN (SELECT id FROM dentists WHERE user_id = app_current_user_id()));

DROP POLICY IF EXISTS payment_events_clinic ON payment_events;
CREATE POLICY payment_events_clinic ON payment_events
  FOR SELECT
  USING (
    checkout_request_id IN (
      SELECT t.checkout_request_id FROM mpesa_transactions t
      JOIN clinics c ON c.id = t.clinic_id
      WHERE c.user_id = app_current_user_id()
    )
  );

DROP POLICY IF EXISTS audit_logs_own ON audit_logs;
CREATE POLICY audit_logs_own ON audit_logs
  FOR SELECT
  USING (actor_user_id = app_current_user_id());

DROP POLICY IF EXISTS audit_logs_insert ON audit_logs;
CREATE POLICY audit_logs_insert ON audit_logs
  FOR INSERT
  WITH CHECK (actor_user_id IS NULL OR actor_user_id = app_current_user_id());
