-- Feature 08 FR-011: the governed cohort membership lifecycle (J125).
-- Additive only. New CONTROL_PLANE tables keyed by tenant_id, reached only by
-- the NestJS backend as service_role; no client grant. cohort_members is not
-- changed and its rows are neither rewritten nor imported.
--
-- Forward recovery: every object here is new. To withdraw the feature, deploy
-- the earlier readers, then ship a new migration that drops the tables
-- cohort_membership_versions and cohort_membership_drafts (export their rows
-- first: without them the readers fall back to cohort_members). A wrong
-- membership is corrected by publishing a new version, never by editing rows.

--   cohort_membership_drafts  CONTROL_PLANE  owner: release authority (feature 08)
CREATE TABLE IF NOT EXISTS public.cohort_membership_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  cohort_key varchar(64) NOT NULL,
  status varchar(16) NOT NULL CHECK (status IN ('ACTIVE', 'REMOVED')),
  base_version integer NOT NULL CHECK (base_version >= 0),
  reason varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  drafted_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cohort_membership_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT cohort_membership_drafts_content_key UNIQUE (id, tenant_id, cohort_key, status, drafted_by)
);
CREATE INDEX IF NOT EXISTS idx_cohort_membership_drafts_tenant_created
  ON public.cohort_membership_drafts (tenant_id, created_at DESC);

--   cohort_membership_versions  CONTROL_PLANE  owner: release authority (feature 08)
CREATE TABLE IF NOT EXISTS public.cohort_membership_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id uuid NOT NULL,
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE RESTRICT,
  cohort_key varchar(64) NOT NULL,
  status varchar(16) NOT NULL CHECK (status IN ('ACTIVE', 'REMOVED')),
  version integer NOT NULL CHECK (version > 0),
  effective_from timestamptz NOT NULL,
  receipt_ref varchar(256) NOT NULL CHECK (btrim(receipt_ref) <> ''),
  drafted_by uuid NOT NULL,
  approved_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cohort_membership_versions_two_people CHECK (approved_by <> drafted_by),
  CONSTRAINT cohort_membership_versions_draft_key UNIQUE (draft_id),
  CONSTRAINT cohort_membership_versions_intent_key UNIQUE (intent_id),
  CONSTRAINT cohort_membership_versions_version_key UNIQUE (tenant_id, cohort_key, version),
  CONSTRAINT cohort_membership_versions_draft_fk
    FOREIGN KEY (draft_id, tenant_id, cohort_key, status, drafted_by)
    REFERENCES public.cohort_membership_drafts (id, tenant_id, cohort_key, status, drafted_by)
    ON DELETE RESTRICT
);

DROP TRIGGER IF EXISTS cohort_membership_drafts_append_only ON public.cohort_membership_drafts;
CREATE TRIGGER cohort_membership_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.cohort_membership_drafts
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();
DROP TRIGGER IF EXISTS cohort_membership_drafts_no_truncate ON public.cohort_membership_drafts;
CREATE TRIGGER cohort_membership_drafts_no_truncate
  BEFORE TRUNCATE ON public.cohort_membership_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

DROP TRIGGER IF EXISTS cohort_membership_versions_append_only ON public.cohort_membership_versions;
CREATE TRIGGER cohort_membership_versions_append_only
  BEFORE UPDATE OR DELETE ON public.cohort_membership_versions
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();
DROP TRIGGER IF EXISTS cohort_membership_versions_no_truncate ON public.cohort_membership_versions;
CREATE TRIGGER cohort_membership_versions_no_truncate
  BEFORE TRUNCATE ON public.cohort_membership_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

ALTER TABLE public.cohort_membership_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cohort_membership_drafts FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS cohort_membership_drafts_deny_direct ON public.cohort_membership_drafts;
CREATE POLICY cohort_membership_drafts_deny_direct ON public.cohort_membership_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.cohort_membership_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cohort_membership_versions FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS cohort_membership_versions_deny_direct ON public.cohort_membership_versions;
CREATE POLICY cohort_membership_versions_deny_direct ON public.cohort_membership_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
