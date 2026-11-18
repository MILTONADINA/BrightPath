-- Feature 34 (BPA-SESSION-CUSTODY): session-custody control plane and the
-- quarantine of the legacy credential columns.
--
-- 1. security_profile_versions  (FR-004/FR-005) - approved, versioned security
--    parameter sets for one provider project and environment.
-- 2. custody_evidence_receipts  (FR-001/FR-007) - custody verdict, parameter
--    comparison and redacted-inventory receipts; digests only, no secret column.
--
-- Closed catalogue class: PLATFORM_CONTROL_PLANE (both tables; see
-- scripts/migration-rls-control-plane-allowlist.json). They carry no tenant
-- data and no tenant_id: scope is server-derived (the platform), written only
-- by the backend operator path (service_role) and never caller-selected. RLS is
-- enabled with deny-direct policies for anon/authenticated, every client grant
-- is revoked, and an UPDATE/DELETE trigger makes both tables append-only in the
-- database, not only in code.
--
-- 3. Quarantine (FR-008, step 4 of the spec's expand/contract order): revoke
--    every client-role privilege on public.users.password_hash and
--    public.users.two_factor_secret. Client roles already hold no table-level
--    privilege on public.users (20260822132000), so this states the column
--    deny explicitly and is behaviour-neutral. The DROP COLUMN step is NOT in
--    this migration: it follows a verified backup, a green rehearsal and one
--    release with zero readers. Rollback never re-grants these privileges.
BEGIN;

-- ---------------------------------------------------------------- tables

CREATE TABLE IF NOT EXISTS public.security_profile_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id varchar(100) NOT NULL,
  version integer NOT NULL,
  parameters jsonb NOT NULL,
  evidence_max_age_seconds integer NOT NULL,
  approved_by uuid NOT NULL,
  approved_at timestamptz NOT NULL,
  supersedes uuid NULL REFERENCES public.security_profile_versions (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT security_profile_versions_profile_version_key
    UNIQUE (profile_id, version),
  CONSTRAINT security_profile_versions_version_positive CHECK (version > 0),
  CONSTRAINT security_profile_versions_evidence_age_positive
    CHECK (evidence_max_age_seconds > 0),
  CONSTRAINT security_profile_versions_profile_id_format
    CHECK (profile_id ~ '^[A-Za-z0-9_.-]{1,100}$'),
  -- Closed top-level shape; per-key validation is the backend closed schema
  -- (security-profile.helper.ts, unknown key = rejected).
  CONSTRAINT security_profile_versions_parameters_shape CHECK (
    jsonb_typeof(parameters) = 'object'
    AND jsonb_typeof(parameters -> 'entries') = 'object'
    AND jsonb_typeof(parameters -> 'required_provider_features') = 'array'
    AND (parameters - 'entries' - 'required_provider_features') = '{}'::jsonb
  )
);

CREATE TABLE IF NOT EXISTS public.custody_evidence_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL,
  claim varchar(100) NOT NULL,
  status varchar(30) NOT NULL,
  evidence_ids text[] NOT NULL DEFAULT '{}'::text[],
  evidence_digest varchar(80) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT custody_evidence_receipts_run_id_key UNIQUE (run_id),
  CONSTRAINT custody_evidence_receipts_claim_digest_key
    UNIQUE (claim, evidence_digest),
  CONSTRAINT custody_evidence_receipts_status_check CHECK (
    status IN ('PROPOSAL', 'ACCEPTED', 'REJECTED', 'NO_CLAIM', 'RECORDED')
  ),
  CONSTRAINT custody_evidence_receipts_claim_format
    CHECK (claim ~ '^[A-Z][A-Z0-9_]{0,99}$'),
  CONSTRAINT custody_evidence_receipts_digest_format
    CHECK (evidence_digest ~ '^sha256:[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS idx_custody_evidence_receipts_claim_created
  ON public.custody_evidence_receipts (claim, created_at DESC);

-- ---------------------------------------------------------------- append-only

CREATE OR REPLACE FUNCTION public.bpa_session_custody_reject_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only (%)', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_session_custody_reject_change()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS security_profile_versions_immutable
  ON public.security_profile_versions;
CREATE TRIGGER security_profile_versions_immutable
BEFORE UPDATE OR DELETE ON public.security_profile_versions
FOR EACH ROW EXECUTE FUNCTION public.bpa_session_custody_reject_change();

DROP TRIGGER IF EXISTS custody_evidence_receipts_immutable
  ON public.custody_evidence_receipts;
CREATE TRIGGER custody_evidence_receipts_immutable
BEFORE UPDATE OR DELETE ON public.custody_evidence_receipts
FOR EACH ROW EXECUTE FUNCTION public.bpa_session_custody_reject_change();

-- ---------------------------------------------------------------- RLS / grants

REVOKE ALL ON TABLE public.security_profile_versions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.custody_evidence_receipts FROM PUBLIC, anon, authenticated;

ALTER TABLE public.security_profile_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS security_profile_versions_deny_direct ON public.security_profile_versions;
CREATE POLICY security_profile_versions_deny_direct ON public.security_profile_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.custody_evidence_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS custody_evidence_receipts_deny_direct ON public.custody_evidence_receipts;
CREATE POLICY custody_evidence_receipts_deny_direct ON public.custody_evidence_receipts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ---------------------------------------------------------------- quarantine

REVOKE ALL (password_hash, two_factor_secret) ON TABLE public.users
  FROM PUBLIC, anon, authenticated;

COMMENT ON COLUMN public.users.password_hash IS
  'QUARANTINED (feature 34 FR-008): legacy, no reader or writer; client privileges revoked; drop after rehearsal and one zero-reader release.';
COMMENT ON COLUMN public.users.two_factor_secret IS
  'QUARANTINED (feature 34 FR-008): legacy, no reader or writer; client privileges revoked; drop after rehearsal and one zero-reader release.';

COMMIT;
