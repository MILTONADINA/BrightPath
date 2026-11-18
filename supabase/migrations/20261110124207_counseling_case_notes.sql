-- BPA-COUNSELING (features/feature-10-counseling.md, FR-001, FR-007, FR-004
-- prerequisite): the confidential case partitions the spec adds beside the
-- legacy counseling_sessions and welfare_records tables, which stay untouched.
--
--   counseling_referrals             minimum referral identity (one per intent)
--   counseling_cases                 one case per referral
--   counseling_case_assignments      professional-to-case interval (resource predicate)
--   counseling_case_note_versions    append-only professional note versions
--
-- Every table carries tenant_id and organization_id with composite same-scope
-- foreign keys. RLS is enabled and denies anon/authenticated; the backend
-- reaches these tables only through service_role, which bypasses RLS, so every
-- backend query predicates tenant and school explicitly.
--
-- Note bodies are stored encrypted by the application (EncryptionService) and
-- carry encryption_key_version (O-10-4). No counseling operation is admitted by
-- the first release profile (FR-009), so these tables hold no rows in release 1.
--
-- Rollback (manual, owner-authorised, empty tables only):
--   DROP TABLE public.counseling_case_note_versions;
--   DROP TABLE public.counseling_case_assignments;
--   DROP TABLE public.counseling_cases;
--   DROP TABLE public.counseling_referrals;
--   DROP FUNCTION public.bpa_counseling_reject_change();
BEGIN;

CREATE TABLE public.counseling_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  referrer_principal_id UUID NOT NULL,
  category_code VARCHAR(40) NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'submitted',
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT counseling_referrals_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT counseling_referrals_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT counseling_referrals_intent_key
    UNIQUE (tenant_id, organization_id, referrer_principal_id, intent_id),
  CONSTRAINT counseling_referrals_scope_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT counseling_referrals_category_check
    CHECK (category_code ~ '^[a-z][a-z0-9_]{0,39}$'),
  CONSTRAINT counseling_referrals_status_check
    CHECK (status IN ('submitted')),
  CONSTRAINT counseling_referrals_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$')
);

CREATE TABLE public.counseling_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  referral_id UUID NOT NULL,
  lifecycle_state VARCHAR(20) NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT counseling_cases_referral_fkey
    FOREIGN KEY (tenant_id, organization_id, referral_id)
    REFERENCES public.counseling_referrals(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT counseling_cases_referral_key
    UNIQUE (tenant_id, referral_id),
  CONSTRAINT counseling_cases_scope_key
    UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT counseling_cases_lifecycle_check
    CHECK (lifecycle_state IN ('open', 'closed'))
);

CREATE TABLE public.counseling_case_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  case_id UUID NOT NULL,
  professional_principal_id UUID NOT NULL,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  effective_to TIMESTAMPTZ,
  assigned_by UUID NOT NULL,
  CONSTRAINT counseling_case_assignments_case_fkey
    FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.counseling_cases(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT counseling_case_assignments_interval_check
    CHECK (effective_to IS NULL OR effective_to > effective_from)
);
-- At most one open interval per (case, professional). Closing an interval
-- (reassignment) sets effective_to in the same transaction as the new row.
CREATE UNIQUE INDEX counseling_case_assignments_open_key
  ON public.counseling_case_assignments (tenant_id, case_id, professional_principal_id)
  WHERE effective_to IS NULL;
CREATE INDEX counseling_case_assignments_predicate_idx
  ON public.counseling_case_assignments
  (tenant_id, organization_id, case_id, professional_principal_id, effective_to);

CREATE TABLE public.counseling_case_note_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  case_id UUID NOT NULL,
  version INTEGER NOT NULL,
  prev_version_id UUID,
  author_principal_id UUID NOT NULL,
  body_encrypted TEXT NOT NULL,
  encryption_key_version INTEGER NOT NULL DEFAULT 1,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT counseling_case_note_versions_case_fkey
    FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.counseling_cases(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT counseling_case_note_versions_prev_fkey
    FOREIGN KEY (tenant_id, prev_version_id)
    REFERENCES public.counseling_case_note_versions(tenant_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT counseling_case_note_versions_tenant_id_key
    UNIQUE (tenant_id, id),
  CONSTRAINT counseling_case_note_versions_version_key
    UNIQUE (tenant_id, case_id, version),
  CONSTRAINT counseling_case_note_versions_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT counseling_case_note_versions_version_check
    CHECK (version >= 1),
  CONSTRAINT counseling_case_note_versions_body_check
    CHECK (btrim(body_encrypted) <> ''),
  CONSTRAINT counseling_case_note_versions_key_version_check
    CHECK (encryption_key_version >= 1),
  CONSTRAINT counseling_case_note_versions_digest_check
    CHECK (request_digest ~ '^[0-9a-f]{64}$')
);

-- Append-only: a note version is never updated or deleted, so an amendment is a
-- new version that links to its predecessor. The grants below also withhold
-- UPDATE, DELETE and TRUNCATE from the backend role; this trigger is the second
-- layer for any role that keeps them.
CREATE OR REPLACE FUNCTION public.bpa_counseling_reject_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only (%)', TG_TABLE_NAME, TG_OP
    USING ERRCODE = '23514';
END;
$$;
REVOKE ALL ON FUNCTION public.bpa_counseling_reject_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER counseling_case_note_versions_append_only
BEFORE UPDATE OR DELETE ON public.counseling_case_note_versions
FOR EACH ROW EXECUTE FUNCTION public.bpa_counseling_reject_change();

-- Row level security: enabled on every new table, with an explicit deny policy
-- for the non-bypass client roles. Backend access is service_role only.
-- Literal DDL (one block per table) so the RLS lint can replay it.
ALTER TABLE public.counseling_referrals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_referrals FROM anon, authenticated;
DROP POLICY IF EXISTS counseling_referrals_deny_direct ON public.counseling_referrals;
CREATE POLICY counseling_referrals_deny_direct ON public.counseling_referrals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.counseling_cases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_cases FROM anon, authenticated;
DROP POLICY IF EXISTS counseling_cases_deny_direct ON public.counseling_cases;
CREATE POLICY counseling_cases_deny_direct ON public.counseling_cases
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.counseling_case_assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_case_assignments FROM anon, authenticated;
DROP POLICY IF EXISTS counseling_case_assignments_deny_direct ON public.counseling_case_assignments;
CREATE POLICY counseling_case_assignments_deny_direct ON public.counseling_case_assignments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.counseling_case_note_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.counseling_case_note_versions FROM anon, authenticated;
DROP POLICY IF EXISTS counseling_case_note_versions_deny_direct ON public.counseling_case_note_versions;
CREATE POLICY counseling_case_note_versions_deny_direct ON public.counseling_case_note_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Supabase's default privileges give service_role ALL. Strip it, then grant
-- only what the backend uses. The note table is append-only (SELECT, INSERT).
REVOKE ALL ON TABLE public.counseling_referrals FROM service_role;
GRANT SELECT, INSERT ON TABLE public.counseling_referrals TO service_role;

REVOKE ALL ON TABLE public.counseling_cases FROM service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.counseling_cases TO service_role;

REVOKE ALL ON TABLE public.counseling_case_assignments FROM service_role;
GRANT SELECT, INSERT, UPDATE ON TABLE public.counseling_case_assignments TO service_role;

REVOKE ALL ON TABLE public.counseling_case_note_versions FROM service_role;
GRANT SELECT, INSERT ON TABLE public.counseling_case_note_versions TO service_role;

COMMIT;
