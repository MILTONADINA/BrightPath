-- Feature 82 FR-015..FR-017 (J168): versioned, append-only duty-conflict rules.
--
-- Scope classes:
--   access_duty_platform_rule_drafts        CONTROL_PLANE owner: platform operations; operator-only, no tenant
--   access_duty_platform_rule_approvals     CONTROL_PLANE  owner: platform operations; operator-only, no tenant
--   access_duty_platform_rule_publications  CONTROL_PLANE  owner: platform operations; operator-only, no tenant
--   access_duty_school_rule_drafts          SCHOOL         owner: feature 82; one school of one tenant
--   access_duty_school_rule_approvals       SCHOOL         owner: feature 82; one school of one tenant
--   access_duty_school_rule_publications    SCHOOL         owner: feature 82; one school of one tenant
--
-- Two scopes. access_duty_platform_rule_* are CONTROL_PLANE tables: platform-
-- wide rules with no tenant, written only by platform operators through NestJS.
-- access_duty_school_rule_* are SCHOOL tables with composite same-scope keys.
-- A version is a draft (the complete pair list of its scope), one approval and
-- one publication, each a separate row. The database refuses the drafter as
-- approver, the approver as platform publisher, the drafter as school
-- publisher, a publication without an approval, a back-dated effective instant,
-- and every UPDATE, DELETE and TRUNCATE.
--
-- Additive only: no existing table, row, policy or grant changes, and
-- public.access_duty_conflicts is neither rewritten nor imported. No rule is
-- seeded.
--
-- Forward recovery: a new migration drops the three publication tables, then
-- the approval tables, then the draft tables. That removes the published rules
-- and returns the grant store's read to the existing rows only, so the backend
-- that reads these tables must be rolled back first.
BEGIN;

CREATE TABLE IF NOT EXISTS public.access_duty_platform_rule_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  base_version integer NOT NULL CHECK (base_version >= 0),
  pairs jsonb NOT NULL CHECK (jsonb_typeof(pairs) = 'array'),
  reason varchar(500) NOT NULL CHECK (char_length(btrim(reason)) >= 1),
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  CONSTRAINT access_duty_platform_rule_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT access_duty_platform_rule_drafts_author_key UNIQUE (id, drafted_by)
);

CREATE TABLE IF NOT EXISTS public.access_duty_platform_rule_approvals (
  draft_id uuid NOT NULL,
  drafted_by uuid NOT NULL,
  approved_by uuid NOT NULL,
  approved_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  CONSTRAINT access_duty_platform_rule_approvals_pkey PRIMARY KEY (draft_id),
  CONSTRAINT access_duty_platform_rule_approvals_intent_key UNIQUE (intent_id),
  CONSTRAINT access_duty_platform_rule_approvals_approver_key UNIQUE (draft_id, approved_by),
  CONSTRAINT access_duty_platform_rule_approvals_draft_fkey FOREIGN KEY (draft_id, drafted_by)
    REFERENCES public.access_duty_platform_rule_drafts (id, drafted_by),
  CONSTRAINT access_duty_platform_rule_approvals_not_drafter CHECK (approved_by <> drafted_by)
);

CREATE TABLE IF NOT EXISTS public.access_duty_platform_rule_publications (
  draft_id uuid NOT NULL,
  approved_by uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no > 0),
  published_by uuid NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  effective_from timestamptz NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  CONSTRAINT access_duty_platform_rule_publications_pkey PRIMARY KEY (draft_id),
  CONSTRAINT access_duty_platform_rule_publications_intent_key UNIQUE (intent_id),
  CONSTRAINT access_duty_platform_rule_publications_version_key UNIQUE (version_no),
  CONSTRAINT access_duty_platform_rule_publications_approval_fkey FOREIGN KEY (draft_id, approved_by)
    REFERENCES public.access_duty_platform_rule_approvals (draft_id, approved_by),
  CONSTRAINT access_duty_platform_rule_publications_not_approver CHECK (published_by <> approved_by),
  CONSTRAINT access_duty_platform_rule_publications_not_backdated CHECK (effective_from >= published_at)
);

CREATE TABLE IF NOT EXISTS public.access_duty_school_rule_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  base_version integer NOT NULL CHECK (base_version >= 0),
  pairs jsonb NOT NULL CHECK (jsonb_typeof(pairs) = 'array'),
  reason varchar(500) NOT NULL CHECK (char_length(btrim(reason)) >= 1),
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  CONSTRAINT access_duty_school_rule_drafts_school_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id),
  CONSTRAINT access_duty_school_rule_drafts_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT access_duty_school_rule_drafts_author_key UNIQUE (id, tenant_id, organization_id, drafted_by)
);

CREATE TABLE IF NOT EXISTS public.access_duty_school_rule_approvals (
  draft_id uuid NOT NULL,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  drafted_by uuid NOT NULL,
  approved_by uuid NOT NULL,
  approved_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  CONSTRAINT access_duty_school_rule_approvals_pkey PRIMARY KEY (draft_id),
  CONSTRAINT access_duty_school_rule_approvals_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT access_duty_school_rule_approvals_author_key UNIQUE (draft_id, tenant_id, organization_id, drafted_by),
  CONSTRAINT access_duty_school_rule_approvals_draft_fkey FOREIGN KEY (draft_id, tenant_id, organization_id, drafted_by)
    REFERENCES public.access_duty_school_rule_drafts (id, tenant_id, organization_id, drafted_by),
  CONSTRAINT access_duty_school_rule_approvals_not_drafter CHECK (approved_by <> drafted_by)
);

CREATE TABLE IF NOT EXISTS public.access_duty_school_rule_publications (
  draft_id uuid NOT NULL,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  drafted_by uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no > 0),
  published_by uuid NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  effective_from timestamptz NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  CONSTRAINT access_duty_school_rule_publications_pkey PRIMARY KEY (draft_id),
  CONSTRAINT access_duty_school_rule_publications_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT access_duty_school_rule_publications_version_key UNIQUE (tenant_id, organization_id, version_no),
  CONSTRAINT access_duty_school_rule_publications_approval_fkey FOREIGN KEY (draft_id, tenant_id, organization_id, drafted_by)
    REFERENCES public.access_duty_school_rule_approvals (draft_id, tenant_id, organization_id, drafted_by),
  CONSTRAINT access_duty_school_rule_publications_not_drafter CHECK (published_by <> drafted_by),
  CONSTRAINT access_duty_school_rule_publications_not_backdated CHECK (effective_from >= published_at)
);

CREATE INDEX IF NOT EXISTS idx_access_duty_school_rule_drafts_scope
  ON public.access_duty_school_rule_drafts (tenant_id, organization_id, id);

DROP TRIGGER IF EXISTS access_duty_platform_rule_drafts_append_only ON public.access_duty_platform_rule_drafts;
CREATE TRIGGER access_duty_platform_rule_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.access_duty_platform_rule_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();
DROP TRIGGER IF EXISTS access_duty_platform_rule_drafts_no_truncate ON public.access_duty_platform_rule_drafts;
CREATE TRIGGER access_duty_platform_rule_drafts_no_truncate
  BEFORE TRUNCATE ON public.access_duty_platform_rule_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS access_duty_platform_rule_approvals_append_only ON public.access_duty_platform_rule_approvals;
CREATE TRIGGER access_duty_platform_rule_approvals_append_only
  BEFORE UPDATE OR DELETE ON public.access_duty_platform_rule_approvals
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();
DROP TRIGGER IF EXISTS access_duty_platform_rule_approvals_no_truncate ON public.access_duty_platform_rule_approvals;
CREATE TRIGGER access_duty_platform_rule_approvals_no_truncate
  BEFORE TRUNCATE ON public.access_duty_platform_rule_approvals
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS access_duty_platform_rule_publications_append_only ON public.access_duty_platform_rule_publications;
CREATE TRIGGER access_duty_platform_rule_publications_append_only
  BEFORE UPDATE OR DELETE ON public.access_duty_platform_rule_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();
DROP TRIGGER IF EXISTS access_duty_platform_rule_publications_no_truncate ON public.access_duty_platform_rule_publications;
CREATE TRIGGER access_duty_platform_rule_publications_no_truncate
  BEFORE TRUNCATE ON public.access_duty_platform_rule_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS access_duty_school_rule_drafts_append_only ON public.access_duty_school_rule_drafts;
CREATE TRIGGER access_duty_school_rule_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.access_duty_school_rule_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();
DROP TRIGGER IF EXISTS access_duty_school_rule_drafts_no_truncate ON public.access_duty_school_rule_drafts;
CREATE TRIGGER access_duty_school_rule_drafts_no_truncate
  BEFORE TRUNCATE ON public.access_duty_school_rule_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS access_duty_school_rule_approvals_append_only ON public.access_duty_school_rule_approvals;
CREATE TRIGGER access_duty_school_rule_approvals_append_only
  BEFORE UPDATE OR DELETE ON public.access_duty_school_rule_approvals
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();
DROP TRIGGER IF EXISTS access_duty_school_rule_approvals_no_truncate ON public.access_duty_school_rule_approvals;
CREATE TRIGGER access_duty_school_rule_approvals_no_truncate
  BEFORE TRUNCATE ON public.access_duty_school_rule_approvals
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS access_duty_school_rule_publications_append_only ON public.access_duty_school_rule_publications;
CREATE TRIGGER access_duty_school_rule_publications_append_only
  BEFORE UPDATE OR DELETE ON public.access_duty_school_rule_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();
DROP TRIGGER IF EXISTS access_duty_school_rule_publications_no_truncate ON public.access_duty_school_rule_publications;
CREATE TRIGGER access_duty_school_rule_publications_no_truncate
  BEFORE TRUNCATE ON public.access_duty_school_rule_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

ALTER TABLE public.access_duty_platform_rule_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_platform_rule_drafts_deny_direct ON public.access_duty_platform_rule_drafts;
CREATE POLICY access_duty_platform_rule_drafts_deny_direct ON public.access_duty_platform_rule_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_platform_rule_drafts FROM anon, authenticated;

ALTER TABLE public.access_duty_platform_rule_approvals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_platform_rule_approvals_deny_direct ON public.access_duty_platform_rule_approvals;
CREATE POLICY access_duty_platform_rule_approvals_deny_direct ON public.access_duty_platform_rule_approvals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_platform_rule_approvals FROM anon, authenticated;

ALTER TABLE public.access_duty_platform_rule_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_platform_rule_publications_deny_direct ON public.access_duty_platform_rule_publications;
CREATE POLICY access_duty_platform_rule_publications_deny_direct ON public.access_duty_platform_rule_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_platform_rule_publications FROM anon, authenticated;

ALTER TABLE public.access_duty_school_rule_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_school_rule_drafts_deny_direct ON public.access_duty_school_rule_drafts;
CREATE POLICY access_duty_school_rule_drafts_deny_direct ON public.access_duty_school_rule_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_school_rule_drafts FROM anon, authenticated;

ALTER TABLE public.access_duty_school_rule_approvals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_school_rule_approvals_deny_direct ON public.access_duty_school_rule_approvals;
CREATE POLICY access_duty_school_rule_approvals_deny_direct ON public.access_duty_school_rule_approvals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_school_rule_approvals FROM anon, authenticated;

ALTER TABLE public.access_duty_school_rule_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_school_rule_publications_deny_direct ON public.access_duty_school_rule_publications;
CREATE POLICY access_duty_school_rule_publications_deny_direct ON public.access_duty_school_rule_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_school_rule_publications FROM anon, authenticated;

COMMIT;
