-- Feature 79 (BPB-SECURITY-CONTENT-HEADERS): control-plane tables for the
-- redirect allowlist (FR-008), deployed response-policy evidence (FR-011) and
-- versioned rich-text sanitiser policies (FR-006).
--
-- Closed catalogue class: CONTROL_PLANE (STRUCT-CLOSED-CLASS, decided
-- 2026-10-09); recorded in scripts/migration-rls-control-plane-allowlist.json
-- as PLATFORM_CONTROL_PLANE, the lint's vocabulary for it. These are global,
-- operator/release-tooling records with no tenant route, so they carry no
-- tenant_id; omission is not a wildcard. RLS is enabled with an explicit
-- deny-direct policy for anon/authenticated; only the backend service role
-- (which bypasses RLS) reads or writes them. response_policy_evidence is
-- append-only: a trigger refuses UPDATE and DELETE.
--
-- Rollback (forward-fix): no existing table is changed; dropping the three
-- tables and the trigger function restores the previous state, and the
-- previous artifact never reads them.
BEGIN;

CREATE TABLE IF NOT EXISTS public.redirect_allowlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  surface varchar(20) NOT NULL CHECK (surface IN ('portal', 'marketing', 'api', 'native')),
  origin varchar(255) NOT NULL CHECK (origin ~ '^https?://[^/*@?#\s]+$'),
  path_prefix varchar(500) NOT NULL CHECK (path_prefix LIKE '/%' AND position('*' IN path_prefix) = 0),
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz NULL,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT redirect_allowlist_validity CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT redirect_allowlist_unique UNIQUE (surface, origin, path_prefix, valid_from)
);

CREATE INDEX IF NOT EXISTS redirect_allowlist_surface_idx
  ON public.redirect_allowlist (surface, valid_from);

CREATE TABLE IF NOT EXISTS public.response_policy_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  artifact_id varchar(200) NOT NULL,
  environment varchar(50) NOT NULL,
  url varchar(2000) NOT NULL,
  status integer NOT NULL CHECK (status BETWEEN 100 AND 599),
  response_kind varchar(20) NOT NULL
    CHECK (response_kind IN ('success', 'client_error', 'server_error', 'static_asset', 'service_worker')),
  headers_digest char(64) NOT NULL,
  result varchar(10) NOT NULL CHECK (result IN ('pass', 'fail')),
  violations jsonb NOT NULL DEFAULT '[]'::jsonb,
  captured_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS response_policy_evidence_artifact_idx
  ON public.response_policy_evidence (artifact_id, environment);

CREATE TABLE IF NOT EXISTS public.sanitizer_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version varchar(50) NOT NULL UNIQUE,
  allowed_tags text[] NOT NULL,
  allowed_attrs text[] NOT NULL,
  allowed_schemes text[] NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.response_policy_evidence_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'response_policy_evidence is append-only';
END;
$$;

DROP TRIGGER IF EXISTS response_policy_evidence_append_only ON public.response_policy_evidence;
CREATE TRIGGER response_policy_evidence_append_only
  BEFORE UPDATE OR DELETE ON public.response_policy_evidence
  FOR EACH ROW EXECUTE FUNCTION public.response_policy_evidence_append_only();

REVOKE ALL ON public.redirect_allowlist FROM anon, authenticated;
REVOKE ALL ON public.response_policy_evidence FROM anon, authenticated;
REVOKE ALL ON public.sanitizer_policies FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.response_policy_evidence_append_only() FROM PUBLIC;

ALTER TABLE public.redirect_allowlist ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS redirect_allowlist_deny_direct ON public.redirect_allowlist;
CREATE POLICY redirect_allowlist_deny_direct ON public.redirect_allowlist
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.response_policy_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS response_policy_evidence_deny_direct ON public.response_policy_evidence;
CREATE POLICY response_policy_evidence_deny_direct ON public.response_policy_evidence
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.sanitizer_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sanitizer_policies_deny_direct ON public.sanitizer_policies;
CREATE POLICY sanitizer_policies_deny_direct ON public.sanitizer_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
