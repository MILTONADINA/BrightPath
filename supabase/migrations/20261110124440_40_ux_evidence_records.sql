-- Feature 40 (BPA-UX-ACCESSIBILITY) US-40.4 / FR-005 / FR-014:
-- ux_evidence_records, the release UX evidence store.
--
-- Closed catalogue class: CONTROL_PLANE (STRUCT-CLOSED-CLASS, decided
-- 2026-10-09). Owner: the release owner. There is NO tenant_id and NO
-- organization_id column: these are release-evidence facts about a journey of
-- the product build, not tenant business data, and their scope is derived on
-- the server from the release tooling that writes them.
--
-- Authorization contract (spec Data Model; Dependencies open question 5):
--   * written only by the release-evidence tooling
--     (scripts/release-evidence/record-ux-evidence.mjs) under the dedicated
--     least-privilege NOLOGIN role bp_release_evidence_writer, which holds
--     INSERT only;
--   * never written by a tenant-facing NestJS route, browser or native code;
--   * anon and authenticated are denied every direct access;
--   * append-only: UPDATE, DELETE and TRUNCATE are rejected by trigger.
-- No personal data: no learner, staff, guardian or facilitator identity is
-- stored. `device` is a device model label and `locale` a locale code.
--
-- The kind CHECK admits the four evidence kinds of the spec plus the artifact
-- kinds the evidence gate (ux-evidence-gate.helper.ts) recognises only to
-- refuse them as release or user-success evidence.
BEGIN;

CREATE TABLE IF NOT EXISTS public.ux_evidence_records (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id      text        NOT NULL,
  kind            text        NOT NULL,
  artifact_digest text        NOT NULL,
  device          text        NULL,
  locale          text        NULL,
  result          text        NOT NULL,
  recorded_at     timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT ux_evidence_records_journey_id_check
    CHECK (journey_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$'),
  CONSTRAINT ux_evidence_records_kind_check
    CHECK (kind IN (
      'WIREFLOW_REVIEW',
      'USABILITY_SESSION',
      'DEPLOYED_SYNTHETIC',
      'OBSERVATION_WINDOW',
      'COMPONENT_TEST',
      'SCREENSHOT',
      'MOCKUP',
      'DEVELOPER_RUN'
    )),
  CONSTRAINT ux_evidence_records_digest_check
    CHECK (artifact_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT ux_evidence_records_result_check
    CHECK (result IN ('PASS', 'FAIL')),
  CONSTRAINT ux_evidence_records_device_check
    CHECK (device IS NULL OR char_length(device) BETWEEN 1 AND 120),
  CONSTRAINT ux_evidence_records_locale_check
    CHECK (locale IS NULL OR locale ~ '^[A-Za-z]{2,3}([_-][A-Za-z0-9]{2,8})*$')
);

COMMENT ON TABLE public.ux_evidence_records IS
  'Feature 40 CONTROL_PLANE (STRUCT-CLOSED-CLASS); owner: release owner; no tenant_id by declared class; append-only; release-tooling write role only; no tenant route; no personal data.';

CREATE INDEX IF NOT EXISTS ux_evidence_records_journey_recorded_idx
  ON public.ux_evidence_records (journey_id, recorded_at DESC, id DESC);

-- Append-only guard.
CREATE OR REPLACE FUNCTION public.bp_ux_evidence_records_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'ux_evidence_records.append_only: % is not permitted', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS ux_evidence_records_no_update_delete ON public.ux_evidence_records;
CREATE TRIGGER ux_evidence_records_no_update_delete
  BEFORE UPDATE OR DELETE ON public.ux_evidence_records
  FOR EACH ROW EXECUTE FUNCTION public.bp_ux_evidence_records_append_only();

DROP TRIGGER IF EXISTS ux_evidence_records_no_truncate ON public.ux_evidence_records;
CREATE TRIGGER ux_evidence_records_no_truncate
  BEFORE TRUNCATE ON public.ux_evidence_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_ux_evidence_records_append_only();

-- Row level security: enabled and forced, deny-all for browser roles.
ALTER TABLE public.ux_evidence_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ux_evidence_records FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ux_evidence_records FROM PUBLIC;
REVOKE ALL ON TABLE public.ux_evidence_records FROM anon;
REVOKE ALL ON TABLE public.ux_evidence_records FROM authenticated;
REVOKE ALL ON FUNCTION public.bp_ux_evidence_records_append_only() FROM PUBLIC;

DROP POLICY IF EXISTS ux_evidence_records_deny_anon ON public.ux_evidence_records;
CREATE POLICY ux_evidence_records_deny_anon
  ON public.ux_evidence_records
  AS RESTRICTIVE
  FOR ALL
  TO anon
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS ux_evidence_records_deny_authenticated ON public.ux_evidence_records;
CREATE POLICY ux_evidence_records_deny_authenticated
  ON public.ux_evidence_records
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (false)
  WITH CHECK (false);

-- Dedicated least-privilege writer: NOLOGIN, INSERT only. A release operator
-- is granted membership out of band; the role itself can never log in.
DO $role$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bp_release_evidence_writer') THEN
    CREATE ROLE bp_release_evidence_writer NOLOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END
$role$;

GRANT USAGE ON SCHEMA public TO bp_release_evidence_writer;
GRANT INSERT (journey_id, kind, artifact_digest, device, locale, result)
  ON TABLE public.ux_evidence_records TO bp_release_evidence_writer;

DROP POLICY IF EXISTS ux_evidence_records_writer_insert ON public.ux_evidence_records;
CREATE POLICY ux_evidence_records_writer_insert
  ON public.ux_evidence_records
  AS PERMISSIVE
  FOR INSERT
  TO bp_release_evidence_writer
  WITH CHECK (true);

COMMIT;
