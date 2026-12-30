-- Feature 33 FR-016, FR-019 (feature 34 FR-004/FR-005): the producer of
-- security_profile_versions. Publication appends the version row the custody
-- readiness reader already loads by binding; it never re-binds a deployment.
-- Additive: two new tables; no row is changed, seeded or imported.
--
-- No tenant data and no tenant_id; written only by the backend operator path.
--
-- Scope classes (feature 14 FR-014; closed catalogue, server-derived scope):
--   security_profile_version_drafts  CONTROL_PLANE  owner: platform operations (feature 34); drafts, operator routes only
--   security_profile_version_publications  CONTROL_PLANE  owner: platform operations (feature 34); approvals, operator routes only
--
-- Restore path: forward recovery. Reversal is a new migration that drops the
-- triggers, then the publications table, the drafts table and the function
-- bpa_security_profile_parameters_valid. Published rows
-- of security_profile_versions remain valid.
BEGIN;

-- Feature 33 FR-031: the parameters of a draft in typed, bounded columns. A
-- range is one element of each range_ list; a set of allowed values is one
-- (setting, value) element per value. The catalogue is feature 34's.
CREATE OR REPLACE FUNCTION public.bpa_security_profile_parameters_valid(
  range_settings TEXT[],
  range_minimums INTEGER[],
  range_maximums INTEGER[],
  allowed_settings TEXT[],
  allowed_values INTEGER[],
  features TEXT[]
)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT
    array_position(range_settings, NULL) IS NULL
    AND array_position(range_minimums, NULL) IS NULL
    AND array_position(range_maximums, NULL) IS NULL
    AND array_position(allowed_settings, NULL) IS NULL
    AND array_position(allowed_values, NULL) IS NULL
    AND array_position(features, NULL) IS NULL
    AND cardinality(range_minimums) = cardinality(range_settings)
    AND cardinality(range_maximums) = cardinality(range_settings)
    AND cardinality(allowed_values) = cardinality(allowed_settings)
    AND (range_settings || allowed_settings) <@ ARRAY[
      'bff.session.idle_seconds',
      'bff.session.absolute_seconds',
      'bff.session.login_attempt_seconds',
      'bff.session.refresh_attempt_seconds',
      'bff.provider.timeout_ms',
      'bff.ceremony.recovery_link_seconds',
      'bff.ceremony.setup_link_seconds',
      'bff.ceremony.issue_limit',
      'bff.ceremony.claim_attempts',
      'auth.login.identifier_limit',
      'auth.login.identifier_window_seconds',
      'auth.login.address_limit_per_minute',
      'auth.login.global_limit_per_minute',
      'auth.ceremony.identifier_limit',
      'auth.ceremony.identifier_window_seconds',
      'auth.ceremony.address_limit_per_minute'
    ]::TEXT[]
    AND NOT (range_settings && allowed_settings)
    AND cardinality(range_settings) =
      (SELECT count(DISTINCT s) FROM unnest(range_settings) AS s)
    AND NOT EXISTS (
      SELECT 1 FROM unnest(range_minimums, range_maximums) AS r(lo, hi)
      WHERE r.lo < 0 OR r.lo > r.hi
    )
    AND 0 <= ALL (allowed_values)
    AND NOT EXISTS (
      SELECT 1 FROM unnest(allowed_settings) AS s
      GROUP BY s HAVING count(*) > 32
    )
    AND cardinality(features) <= 32
    AND NOT EXISTS (
      SELECT 1 FROM unnest(features) AS f WHERE f !~ '^[A-Za-z0-9_.-]{1,64}$'
    )
$$;
REVOKE ALL ON FUNCTION public.bpa_security_profile_parameters_valid(TEXT[], INTEGER[], INTEGER[], TEXT[], INTEGER[], TEXT[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bpa_security_profile_parameters_valid(TEXT[], INTEGER[], INTEGER[], TEXT[], INTEGER[], TEXT[]) TO service_role;

--   security_profile_version_drafts  CONTROL_PLANE  owner: platform operations (feature 34)
CREATE TABLE IF NOT EXISTS public.security_profile_version_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id VARCHAR(100) NOT NULL CHECK (profile_id ~ '^[A-Za-z0-9_.-]{1,100}$'),
  range_settings TEXT[] NOT NULL,
  range_minimums INTEGER[] NOT NULL,
  range_maximums INTEGER[] NOT NULL,
  allowed_settings TEXT[] NOT NULL,
  allowed_values INTEGER[] NOT NULL,
  required_provider_features TEXT[] NOT NULL,
  evidence_max_age_seconds INTEGER NOT NULL CHECK (evidence_max_age_seconds > 0),
  base_version INTEGER NOT NULL CHECK (base_version >= 0),
  reason VARCHAR(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  drafted_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_profile_version_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT security_profile_version_drafts_scope_key UNIQUE (id, drafted_by, profile_id),
  CONSTRAINT security_profile_version_drafts_parameters_check CHECK (
    public.bpa_security_profile_parameters_valid(
      range_settings, range_minimums, range_maximums,
      allowed_settings, allowed_values, required_provider_features
    )
  )
);
CREATE INDEX IF NOT EXISTS idx_security_profile_version_drafts_page
  ON public.security_profile_version_drafts (profile_id, created_at DESC, id DESC);

--   security_profile_version_publications  CONTROL_PLANE  owner: platform operations (feature 34)
CREATE TABLE IF NOT EXISTS public.security_profile_version_publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id UUID NOT NULL,
  drafted_by UUID NOT NULL,
  approved_by UUID NOT NULL,
  profile_id VARCHAR(100) NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  weakened_settings TEXT[] NOT NULL DEFAULT '{}',
  reason VARCHAR(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT security_profile_version_publications_two_people CHECK (approved_by <> drafted_by),
  CONSTRAINT security_profile_version_publications_draft_key UNIQUE (draft_id),
  CONSTRAINT security_profile_version_publications_intent_key UNIQUE (intent_id),
  CONSTRAINT security_profile_version_publications_draft_fk
    FOREIGN KEY (draft_id, drafted_by, profile_id)
    REFERENCES public.security_profile_version_drafts (id, drafted_by, profile_id),
  CONSTRAINT security_profile_version_publications_version_fk
    FOREIGN KEY (profile_id, version)
    REFERENCES public.security_profile_versions (profile_id, version)
);

DROP TRIGGER IF EXISTS security_profile_version_drafts_immutable
  ON public.security_profile_version_drafts;
CREATE TRIGGER security_profile_version_drafts_immutable
  BEFORE UPDATE OR DELETE ON public.security_profile_version_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS security_profile_version_drafts_no_truncate
  ON public.security_profile_version_drafts;
CREATE TRIGGER security_profile_version_drafts_no_truncate
  BEFORE TRUNCATE ON public.security_profile_version_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS security_profile_version_publications_immutable
  ON public.security_profile_version_publications;
CREATE TRIGGER security_profile_version_publications_immutable
  BEFORE UPDATE OR DELETE ON public.security_profile_version_publications
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS security_profile_version_publications_no_truncate
  ON public.security_profile_version_publications;
CREATE TRIGGER security_profile_version_publications_no_truncate
  BEFORE TRUNCATE ON public.security_profile_version_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_governed_record_reject_change();

ALTER TABLE public.security_profile_version_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_profile_version_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.security_profile_version_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.security_profile_version_publications FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS security_profile_version_drafts_deny_direct ON public.security_profile_version_drafts;
CREATE POLICY security_profile_version_drafts_deny_direct ON public.security_profile_version_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS security_profile_version_publications_deny_direct ON public.security_profile_version_publications;
CREATE POLICY security_profile_version_publications_deny_direct ON public.security_profile_version_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
