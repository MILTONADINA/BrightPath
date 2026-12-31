-- Separate course aggregate; no release operation, capability or grant is admitted.
-- Forward recovery: retain immutable records and add a corrective migration; never
-- convert or delete the existing school-day attendance tables.
BEGIN;
CREATE UNIQUE INDEX schools_attendance_scope_key ON public.schools(tenant_id, organization_id);
CREATE UNIQUE INDEX course_offerings_attendance_scope_key ON public.course_offerings(tenant_id, organization_id, id);
CREATE UNIQUE INDEX tertiary_period_attendance_scope_key ON public.tertiary_academic_period_versions(tenant_id, organization_id, id);
CREATE UNIQUE INDEX tertiary_assignment_attendance_scope_key ON public.tertiary_lecturer_assignments(tenant_id, organization_id, id);

CREATE TABLE public.course_session_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  offering_id uuid NOT NULL,
  period_id uuid NOT NULL,
  timetable_version integer NOT NULL CHECK (timetable_version > 0),
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) > 0),
  intent_id text NOT NULL CHECK (length(btrim(intent_id)) > 0),
  payload_digest text NOT NULL,
  created_by uuid NOT NULL,
  -- The publication lineage is the published batches of an offering and period
  -- ordered by this column; only the highest one is visible.
  publication_version integer CHECK (publication_version > 0),
  CONSTRAINT course_session_batches_publication_version_key
    UNIQUE (tenant_id, organization_id, offering_id, period_id, publication_version),
  UNIQUE (tenant_id, organization_id, offering_id, idempotency_key),
  UNIQUE (tenant_id, organization_id, intent_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT course_session_batches_offering_scope_fk FOREIGN KEY (tenant_id, organization_id, offering_id) REFERENCES public.course_offerings(tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT course_session_batches_period_scope_fk FOREIGN KEY (tenant_id, organization_id, period_id) REFERENCES public.tertiary_academic_period_versions(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.course_session_batches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_session_batches FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_session_batches TO service_role;

CREATE TABLE public.course_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  batch_id uuid NOT NULL,
  batch_position integer NOT NULL CHECK (batch_position >= 0),
  offering_id uuid NOT NULL,
  period_id uuid NOT NULL,
  session_kind text NOT NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  timezone text NOT NULL CHECK (length(btrim(timezone)) > 0),
  calendar_version text NOT NULL CHECK (length(btrim(calendar_version)) > 0),
  staff_assignment_id uuid,
  room_id uuid,
  staff_id uuid NOT NULL,
  timetable_version integer NOT NULL CHECK (timetable_version > 0),
  roster_version integer NOT NULL DEFAULT 0 CHECK (roster_version >= 0),
  policy_version integer NOT NULL DEFAULT 0 CHECK (policy_version >= 0),
  base_version integer NOT NULL DEFAULT 0 CHECK (base_version >= 0),
  lifecycle_version integer NOT NULL DEFAULT 0 CHECK (lifecycle_version >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT course_sessions_batch_position_key UNIQUE (tenant_id, organization_id, batch_id, batch_position),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT course_sessions_batch_scope_fk FOREIGN KEY (tenant_id, organization_id, batch_id) REFERENCES public.course_session_batches(tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT course_sessions_offering_scope_fk FOREIGN KEY (tenant_id, organization_id, offering_id) REFERENCES public.course_offerings(tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT course_sessions_period_scope_fk FOREIGN KEY (tenant_id, organization_id, period_id) REFERENCES public.tertiary_academic_period_versions(tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT course_sessions_assignment_scope_fk FOREIGN KEY (tenant_id, organization_id, staff_assignment_id) REFERENCES public.tertiary_lecturer_assignments(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.course_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_sessions TO service_role;

CREATE TABLE public.course_session_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  session_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  state text NOT NULL CHECK (state IN ('draft','published','completed','cancelled','corrected')),
  supersedes_version integer,
  changed_by uuid NOT NULL,
  reason text,
  changed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, session_id, version),
  CHECK ((version = 1 AND supersedes_version IS NULL) OR
    (version > 1 AND supersedes_version = version - 1 AND reason IS NOT NULL AND length(btrim(reason)) > 0)),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT course_session_versions_session_scope_fk FOREIGN KEY (tenant_id, organization_id, session_id) REFERENCES public.course_sessions(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.course_session_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_session_versions FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_session_versions TO service_role;

CREATE TABLE public.course_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  session_id uuid NOT NULL,
  learner_id uuid NOT NULL,
  state text NOT NULL DEFAULT 'unmarked' CHECK (state IN ('unmarked','present','absent','late','excused')),
  roster_version integer NOT NULL CHECK (roster_version > 0),
  policy_version integer NOT NULL CHECK (policy_version > 0),
  base_version integer NOT NULL CHECK (base_version > 0),
  intent_id text NOT NULL CHECK (length(btrim(intent_id)) > 0),
  decided_by uuid NOT NULL,
  captured_at timestamptz NOT NULL,
  capture_local_date text NOT NULL CHECK (capture_local_date ~ '^\d{4}-\d{2}-\d{2}$'),
  capture_local_time text NOT NULL CHECK (capture_local_time ~ '^\d{2}:\d{2}:\d{2}$'),
  capture_timezone text NOT NULL CHECK (length(btrim(capture_timezone)) > 0),
  capture_calendar_version text NOT NULL CHECK (length(btrim(capture_calendar_version)) > 0),
  capture_source text NOT NULL CHECK (capture_source IN ('manual','qr','nfc','biometric')),
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, session_id, learner_id),
  UNIQUE (tenant_id, organization_id, session_id, intent_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT course_attendance_session_scope_fk FOREIGN KEY (tenant_id, organization_id, session_id) REFERENCES public.course_sessions(tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT course_attendance_learner_scope_fk FOREIGN KEY (tenant_id, organization_id, learner_id) REFERENCES public.students(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.course_attendance ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_attendance FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_attendance TO service_role;

CREATE TABLE public.course_attendance_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  record_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 1),
  prior_version integer NOT NULL CHECK (prior_version = version - 1),
  state text NOT NULL CHECK (state IN ('unmarked','present','absent','late','excused')),
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  intent_id text NOT NULL CHECK (length(btrim(intent_id)) > 0),
  corrected_by uuid NOT NULL,
  captured_at timestamptz NOT NULL,
  capture_local_date text NOT NULL CHECK (capture_local_date ~ '^\d{4}-\d{2}-\d{2}$'),
  capture_local_time text NOT NULL CHECK (capture_local_time ~ '^\d{2}:\d{2}:\d{2}$'),
  capture_timezone text NOT NULL CHECK (length(btrim(capture_timezone)) > 0),
  capture_calendar_version text NOT NULL CHECK (length(btrim(capture_calendar_version)) > 0),
  capture_source text NOT NULL CHECK (capture_source IN ('manual','qr','nfc','biometric')),
  received_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_attendance_corrections_version_key UNIQUE (tenant_id, organization_id, record_id, version),
  CONSTRAINT course_attendance_corrections_intent_key UNIQUE (tenant_id, organization_id, record_id, intent_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT course_attendance_corrections_record_scope_fk FOREIGN KEY (tenant_id, organization_id, record_id) REFERENCES public.course_attendance(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.course_attendance_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_attendance_corrections FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_attendance_corrections TO service_role;

CREATE TABLE public.attendance_capture_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  session_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (length(btrim(intent_id)) > 0),
  method text NOT NULL CHECK (method IN ('manual','qr','nfc','biometric')),
  learner_id uuid NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('accepted_as_evidence','rejected','quarantined')),
  -- The server-derived principal that submitted the evidence.
  submitted_by uuid NOT NULL,
  risk_flags text[] NOT NULL DEFAULT '{}',
  source_id text,
  -- One-use QR response facts; all null for any other signal.
  challenge_id uuid,
  response_nonce text,
  correction_preserved boolean,
  claimed_captured_at text,
  refusal_reason text,
  -- Capture time of a submitted signal; all null for a QR response.
  captured_at timestamptz,
  capture_local_date text CHECK (capture_local_date ~ '^\d{4}-\d{2}-\d{2}$'),
  capture_local_time text CHECK (capture_local_time ~ '^\d{2}:\d{2}:\d{2}$'),
  capture_timezone text CHECK (length(btrim(capture_timezone)) > 0),
  capture_calendar_version text CHECK (length(btrim(capture_calendar_version)) > 0),
  CONSTRAINT attendance_capture_signals_shape CHECK (
    CASE WHEN challenge_id IS NULL THEN
      num_nulls(captured_at, capture_local_date, capture_local_time, capture_timezone, capture_calendar_version) = 0
      AND num_nonnulls(response_nonce, correction_preserved, claimed_captured_at, refusal_reason) = 0
    ELSE
      method = 'qr'
      AND num_nulls(response_nonce, correction_preserved, claimed_captured_at) = 0
      AND num_nonnulls(captured_at, capture_local_date, capture_local_time, capture_timezone, capture_calendar_version, source_id) = 0
    END),
  received_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, session_id, intent_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT attendance_capture_signals_session_scope_fk FOREIGN KEY (tenant_id, organization_id, session_id) REFERENCES public.course_sessions(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.attendance_capture_signals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_capture_signals FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_capture_signals TO service_role;

CREATE TABLE public.attendance_qr_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  session_id uuid NOT NULL,
  offering_id uuid NOT NULL,
  issuer_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  issuer_authorised boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT attendance_qr_challenges_session_scope_fk FOREIGN KEY (tenant_id, organization_id, session_id) REFERENCES public.course_sessions(tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_qr_challenges_offering_scope_fk FOREIGN KEY (tenant_id, organization_id, offering_id) REFERENCES public.course_offerings(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.attendance_qr_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_qr_challenges FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_qr_challenges TO service_role;

CREATE TABLE public.attendance_nfc_readers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  registered boolean NOT NULL DEFAULT false,
  attested boolean NOT NULL DEFAULT false,
  revoked boolean NOT NULL DEFAULT false,
  last_sequence integer NOT NULL DEFAULT 0 CHECK (last_sequence >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT
);
ALTER TABLE public.attendance_nfc_readers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_nfc_readers FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_nfc_readers TO service_role;

CREATE TABLE public.attendance_nfc_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  card_uid text NOT NULL,
  principal_id uuid NOT NULL,
  revoked boolean NOT NULL DEFAULT false,
  shared boolean NOT NULL DEFAULT false,
  UNIQUE (tenant_id, organization_id, card_uid),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT
);
ALTER TABLE public.attendance_nfc_cards ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_nfc_cards FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_nfc_cards TO service_role;

CREATE TABLE public.attendance_nfc_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  reader_id uuid NOT NULL,
  session_id uuid NOT NULL,
  intent_id text NOT NULL,
  submitted_by uuid NOT NULL,
  tamper_evident boolean NOT NULL,
  verdict_code text,
  UNIQUE (tenant_id, organization_id, reader_id, intent_id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT attendance_nfc_batches_reader_scope_fk FOREIGN KEY (tenant_id, organization_id, reader_id) REFERENCES public.attendance_nfc_readers(tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_nfc_batches_session_scope_fk FOREIGN KEY (tenant_id, organization_id, session_id) REFERENCES public.course_sessions(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.attendance_nfc_batches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_nfc_batches FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_nfc_batches TO service_role;

-- One row per tap of a reader batch, in the order the reader sent them, with
-- the verdict reached for it. The claimed values are what the card said.
CREATE TABLE public.attendance_nfc_batch_taps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  batch_id uuid NOT NULL,
  tap_position integer NOT NULL CHECK (tap_position >= 0),
  sequence integer NOT NULL,
  card_uid text NOT NULL,
  claimed_principal_id text NOT NULL,
  claimed_session_id text NOT NULL,
  challenge_id text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('review','quarantined','rejected')),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, batch_id, tap_position),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT attendance_nfc_batch_taps_batch_scope_fk FOREIGN KEY (tenant_id, organization_id, batch_id) REFERENCES public.attendance_nfc_batches(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.attendance_nfc_batch_taps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_nfc_batch_taps FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_nfc_batch_taps TO service_role;

CREATE TABLE public.attendance_remarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  record_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  purpose text NOT NULL CHECK (purpose <> 'clinical'),
  audience text NOT NULL,
  retention_days integer NOT NULL CHECK (retention_days > 0),
  author_id uuid NOT NULL,
  text text NOT NULL,
  UNIQUE (tenant_id, organization_id, record_id, version),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT attendance_remarks_record_scope_fk FOREIGN KEY (tenant_id, organization_id, record_id) REFERENCES public.course_attendance(tenant_id, organization_id, id) ON DELETE RESTRICT
);
ALTER TABLE public.attendance_remarks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.attendance_remarks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_remarks TO service_role;

CREATE TABLE public.course_attendance_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  operation text NOT NULL,
  resource_id uuid NOT NULL,
  actor_id uuid,
  intent_id text NOT NULL CHECK (length(btrim(intent_id)) > 0),
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) > 0),
  payload_digest text NOT NULL,
  -- What a replay answers with: the written row, its version and receipt time.
  result_id uuid,
  result_version integer CHECK (result_version > 0),
  result_received_at timestamptz,
  CONSTRAINT course_attendance_receipts_result_shape CHECK (
    CASE WHEN operation IN ('batch.publish','remark.write')
      THEN result_version IS NOT NULL ELSE result_id IS NOT NULL END
    AND (operation <> 'qr.respond' OR result_received_at IS NOT NULL)),
  CONSTRAINT course_attendance_receipts_intent_key UNIQUE (tenant_id, organization_id, operation, intent_id),
  CONSTRAINT course_attendance_receipts_idempotency_key UNIQUE (tenant_id, organization_id, operation, idempotency_key),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (organization_id, tenant_id) REFERENCES public.organizations(id, tenant_id) ON DELETE RESTRICT
);
ALTER TABLE public.course_attendance_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_attendance_receipts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.course_attendance_receipts TO service_role;

-- Root objects require a real school profile, not just an organization in the tenant.
ALTER TABLE public.course_session_batches ADD CONSTRAINT course_session_batches_school_fk
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.schools(tenant_id, organization_id) ON DELETE RESTRICT;
ALTER TABLE public.attendance_nfc_readers ADD CONSTRAINT attendance_nfc_readers_school_fk
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.schools(tenant_id, organization_id) ON DELETE RESTRICT;
ALTER TABLE public.attendance_nfc_cards ADD CONSTRAINT attendance_nfc_cards_school_fk
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.schools(tenant_id, organization_id) ON DELETE RESTRICT;
ALTER TABLE public.course_attendance_receipts ADD CONSTRAINT course_attendance_receipts_school_fk
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.schools(tenant_id, organization_id) ON DELETE RESTRICT;
ALTER TABLE public.course_session_batches ADD CONSTRAINT course_session_batches_source_key
  UNIQUE (tenant_id, organization_id, id, offering_id, period_id);
ALTER TABLE public.course_sessions ADD CONSTRAINT course_sessions_batch_source_fk
  FOREIGN KEY (tenant_id, organization_id, batch_id, offering_id, period_id)
  REFERENCES public.course_session_batches(tenant_id, organization_id, id, offering_id, period_id) ON DELETE RESTRICT;
ALTER TABLE public.course_session_versions ADD CONSTRAINT course_session_versions_prior_fk
  FOREIGN KEY (tenant_id, organization_id, session_id, supersedes_version)
  REFERENCES public.course_session_versions(tenant_id, organization_id, session_id, version) ON DELETE RESTRICT;
-- Explicitly remove provider default TRUNCATE grants: row triggers alone do not
-- protect an append-only table from TRUNCATE.
REVOKE TRUNCATE ON public.course_session_batches, public.course_sessions,
  public.course_session_versions, public.course_attendance, public.course_attendance_corrections,
  public.attendance_capture_signals, public.attendance_qr_challenges, public.attendance_nfc_readers,
  public.attendance_nfc_cards, public.attendance_nfc_batches, public.attendance_nfc_batch_taps,
  public.attendance_remarks,
  public.course_attendance_receipts FROM service_role;

-- Explicit default-deny policies document the independent client boundary.
CREATE POLICY course_session_batches_deny_direct ON public.course_session_batches FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY course_sessions_deny_direct ON public.course_sessions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY course_session_versions_deny_direct ON public.course_session_versions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY course_attendance_deny_direct ON public.course_attendance FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY course_attendance_corrections_deny_direct ON public.course_attendance_corrections FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY attendance_capture_signals_deny_direct ON public.attendance_capture_signals FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY attendance_qr_challenges_deny_direct ON public.attendance_qr_challenges FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY attendance_nfc_readers_deny_direct ON public.attendance_nfc_readers FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY attendance_nfc_cards_deny_direct ON public.attendance_nfc_cards FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY attendance_nfc_batches_deny_direct ON public.attendance_nfc_batches FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY attendance_nfc_batch_taps_deny_direct ON public.attendance_nfc_batch_taps FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY attendance_remarks_deny_direct ON public.attendance_remarks FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY course_attendance_receipts_deny_direct ON public.course_attendance_receipts FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE FUNCTION public.tertiary_attendance_refuse_mutation() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'sealed attendance is append-only' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER course_attendance_seal BEFORE UPDATE OR DELETE ON public.course_attendance FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER course_attendance_corrections_seal BEFORE UPDATE OR DELETE ON public.course_attendance_corrections FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER course_session_versions_seal BEFORE UPDATE OR DELETE ON public.course_session_versions FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER attendance_capture_signals_seal BEFORE UPDATE OR DELETE ON public.attendance_capture_signals FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER attendance_qr_challenges_seal BEFORE UPDATE OR DELETE ON public.attendance_qr_challenges FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER attendance_nfc_batches_seal BEFORE UPDATE OR DELETE ON public.attendance_nfc_batches FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER attendance_nfc_batch_taps_seal BEFORE UPDATE OR DELETE ON public.attendance_nfc_batch_taps FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER attendance_remarks_seal BEFORE UPDATE OR DELETE ON public.attendance_remarks FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER course_attendance_receipts_seal BEFORE UPDATE OR DELETE ON public.course_attendance_receipts FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER course_attendance_truncate_seal BEFORE TRUNCATE ON public.course_attendance FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER course_attendance_corrections_truncate_seal BEFORE TRUNCATE ON public.course_attendance_corrections FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER course_session_versions_truncate_seal BEFORE TRUNCATE ON public.course_session_versions FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER attendance_capture_signals_truncate_seal BEFORE TRUNCATE ON public.attendance_capture_signals FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER attendance_qr_challenges_truncate_seal BEFORE TRUNCATE ON public.attendance_qr_challenges FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER attendance_nfc_batches_truncate_seal BEFORE TRUNCATE ON public.attendance_nfc_batches FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER attendance_nfc_batch_taps_truncate_seal BEFORE TRUNCATE ON public.attendance_nfc_batch_taps FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER attendance_remarks_truncate_seal BEFORE TRUNCATE ON public.attendance_remarks FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();
CREATE TRIGGER course_attendance_receipts_truncate_seal BEFORE TRUNCATE ON public.course_attendance_receipts FOR EACH STATEMENT EXECUTE FUNCTION public.tertiary_attendance_refuse_mutation();

-- Serialize successor validation with the immutable root. Unique version keys arbitrate
-- concurrent writers even for a bypass-RLS database role.
CREATE FUNCTION public.tertiary_attendance_correction_prior() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE head integer;
BEGIN
  PERFORM 1 FROM public.course_attendance
    WHERE tenant_id=NEW.tenant_id AND organization_id=NEW.organization_id AND id=NEW.record_id FOR UPDATE;
  SELECT COALESCE(max(version), 1) INTO head FROM public.course_attendance_corrections
    WHERE tenant_id=NEW.tenant_id AND organization_id=NEW.organization_id AND record_id=NEW.record_id;
  IF NEW.prior_version <> head THEN
    RAISE EXCEPTION 'attendance correction prior version conflict' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER course_attendance_correction_prior BEFORE INSERT ON public.course_attendance_corrections
  FOR EACH ROW EXECUTE FUNCTION public.tertiary_attendance_correction_prior();
REVOKE ALL ON FUNCTION public.tertiary_attendance_refuse_mutation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.tertiary_attendance_correction_prior() FROM PUBLIC, anon, authenticated;
COMMIT;
