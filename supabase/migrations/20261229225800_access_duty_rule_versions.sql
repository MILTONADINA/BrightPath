-- Feature 82 FR-015..FR-017 (J168): versioned, append-only duty-conflict rules.
--
-- Scope classes:
--   access_duty_platform_rule_drafts        CONTROL_PLANE owner: platform operations; operator-only, no tenant
--   access_duty_platform_rule_approvals     CONTROL_PLANE  owner: platform operations; operator-only, no tenant
--   access_duty_platform_rule_publications  CONTROL_PLANE  owner: platform operations; operator-only, no tenant
--   access_duty_school_rule_drafts          SCHOOL         owner: feature 82; one school of one tenant
--   access_duty_school_rule_approvals       SCHOOL         owner: feature 82; one school of one tenant
--   access_duty_school_rule_publications    SCHOOL         owner: feature 82; one school of one tenant
--   access_duty_platform_rule_draft_pairs   CONTROL_PLANE  owner: platform operations; operator-only, no tenant
--   access_duty_school_rule_draft_pairs     SCHOOL         owner: feature 82; one school of one tenant
--
-- Two scopes. access_duty_platform_rule_* are CONTROL_PLANE tables: platform-
-- wide rules with no tenant, written only by platform operators through NestJS.
-- access_duty_school_rule_* are SCHOOL tables with composite same-scope keys.
-- A version is a draft (the complete pair list of its scope), one approval and
-- one publication, each a separate row. The pairs are typed rows: the draft
-- holds their number, each row takes one numbered position within it, so a
-- draft written with all its positions can take no further pair. The database refuses the drafter as
-- approver, the approver as platform publisher, the drafter as school
-- publisher, a publication without an approval, a back-dated effective instant,
-- and every UPDATE, DELETE and TRUNCATE.
--
-- Additive only: no existing table, row, policy or grant changes, and
-- public.access_duty_conflicts is neither rewritten nor imported. No rule is
-- seeded.
--
-- Forward recovery: a new migration drops the three publication tables, then
-- the approval tables, then the pair tables, then the draft tables. That removes the published rules
-- and returns the grant store's read to the existing rows only, so the backend
-- that reads these tables must be rolled back first.
BEGIN;

CREATE TABLE IF NOT EXISTS public.access_duty_platform_rule_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  base_version integer NOT NULL CHECK (base_version >= 0),
  pair_count integer NOT NULL CHECK (pair_count BETWEEN 0 AND 200),
  reason varchar(500) NOT NULL CHECK (char_length(btrim(reason)) >= 1),
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  CONSTRAINT access_duty_platform_rule_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT access_duty_platform_rule_drafts_author_key UNIQUE (id, drafted_by),
  CONSTRAINT access_duty_platform_rule_drafts_pair_count_key UNIQUE (id, pair_count)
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
  pair_count integer NOT NULL CHECK (pair_count BETWEEN 0 AND 200),
  reason varchar(500) NOT NULL CHECK (char_length(btrim(reason)) >= 1),
  drafted_by uuid NOT NULL,
  drafted_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  CONSTRAINT access_duty_school_rule_drafts_school_fkey FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id),
  CONSTRAINT access_duty_school_rule_drafts_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT access_duty_school_rule_drafts_author_key UNIQUE (id, tenant_id, organization_id, drafted_by),
  CONSTRAINT access_duty_school_rule_drafts_pair_count_key UNIQUE (id, tenant_id, organization_id, pair_count)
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

CREATE TABLE IF NOT EXISTS public.access_duty_platform_rule_draft_pairs (
  draft_id uuid NOT NULL,
  pair_count integer NOT NULL,
  position integer NOT NULL,
  operation_a varchar(100) NOT NULL CHECK (operation_a ~ '^[A-Za-z0-9_.:-]{1,100}$'),
  operation_b varchar(100) NOT NULL CHECK (operation_b ~ '^[A-Za-z0-9_.:-]{1,100}$'),
  CONSTRAINT access_duty_platform_rule_draft_pairs_pkey PRIMARY KEY (draft_id, position),
  CONSTRAINT access_duty_platform_rule_draft_pairs_pair_key UNIQUE (draft_id, operation_a, operation_b),
  CONSTRAINT access_duty_platform_rule_draft_pairs_position CHECK (position BETWEEN 1 AND pair_count),
  CONSTRAINT access_duty_platform_rule_draft_pairs_two_duties CHECK (operation_a <> operation_b),
  CONSTRAINT access_duty_platform_rule_draft_pairs_draft_fkey FOREIGN KEY (draft_id, pair_count)
    REFERENCES public.access_duty_platform_rule_drafts (id, pair_count)
);

CREATE TABLE IF NOT EXISTS public.access_duty_school_rule_draft_pairs (
  draft_id uuid NOT NULL,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  pair_count integer NOT NULL,
  position integer NOT NULL,
  operation_a varchar(100) NOT NULL CHECK (operation_a ~ '^[A-Za-z0-9_.:-]{1,100}$'),
  operation_b varchar(100) NOT NULL CHECK (operation_b ~ '^[A-Za-z0-9_.:-]{1,100}$'),
  CONSTRAINT access_duty_school_rule_draft_pairs_pkey PRIMARY KEY (draft_id, position),
  CONSTRAINT access_duty_school_rule_draft_pairs_pair_key UNIQUE (draft_id, operation_a, operation_b),
  CONSTRAINT access_duty_school_rule_draft_pairs_position CHECK (position BETWEEN 1 AND pair_count),
  CONSTRAINT access_duty_school_rule_draft_pairs_two_duties CHECK (operation_a <> operation_b),
  CONSTRAINT access_duty_school_rule_draft_pairs_draft_fkey FOREIGN KEY (draft_id, tenant_id, organization_id, pair_count)
    REFERENCES public.access_duty_school_rule_drafts (id, tenant_id, organization_id, pair_count)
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

DROP TRIGGER IF EXISTS access_duty_platform_rule_draft_pairs_append_only ON public.access_duty_platform_rule_draft_pairs;
CREATE TRIGGER access_duty_platform_rule_draft_pairs_append_only
  BEFORE UPDATE OR DELETE ON public.access_duty_platform_rule_draft_pairs
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();
DROP TRIGGER IF EXISTS access_duty_platform_rule_draft_pairs_no_truncate ON public.access_duty_platform_rule_draft_pairs;
CREATE TRIGGER access_duty_platform_rule_draft_pairs_no_truncate
  BEFORE TRUNCATE ON public.access_duty_platform_rule_draft_pairs
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS access_duty_school_rule_draft_pairs_append_only ON public.access_duty_school_rule_draft_pairs;
CREATE TRIGGER access_duty_school_rule_draft_pairs_append_only
  BEFORE UPDATE OR DELETE ON public.access_duty_school_rule_draft_pairs
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();
DROP TRIGGER IF EXISTS access_duty_school_rule_draft_pairs_no_truncate ON public.access_duty_school_rule_draft_pairs;
CREATE TRIGGER access_duty_school_rule_draft_pairs_no_truncate
  BEFORE TRUNCATE ON public.access_duty_school_rule_draft_pairs
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

-- A draft is saved whole: at commit it holds every row it declares. A short
-- published draft would otherwise be unreadable to whoever applies it.
CREATE OR REPLACE FUNCTION public.bp_access_duty_rule_draft_complete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  declared integer;
  held bigint;
BEGIN
  IF TG_TABLE_NAME = 'access_duty_platform_rule_drafts' THEN
    declared := NEW.pair_count;
    SELECT count(*) INTO held FROM public.access_duty_platform_rule_draft_pairs c
     WHERE c.draft_id = NEW.id;
  ELSE
    declared := NEW.pair_count;
    SELECT count(*) INTO held FROM public.access_duty_school_rule_draft_pairs c
     WHERE c.tenant_id = NEW.tenant_id AND c.organization_id = NEW.organization_id
       AND c.draft_id = NEW.id;
  END IF;
  IF held <> declared THEN
    RAISE EXCEPTION 'incomplete draft: % of % rows saved', held, declared
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_access_duty_rule_draft_complete() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS access_duty_platform_rule_drafts_complete ON public.access_duty_platform_rule_drafts;
CREATE CONSTRAINT TRIGGER access_duty_platform_rule_drafts_complete
  AFTER INSERT ON public.access_duty_platform_rule_drafts
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bp_access_duty_rule_draft_complete();

DROP TRIGGER IF EXISTS access_duty_school_rule_drafts_complete ON public.access_duty_school_rule_drafts;
CREATE CONSTRAINT TRIGGER access_duty_school_rule_drafts_complete
  AFTER INSERT ON public.access_duty_school_rule_drafts
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bp_access_duty_rule_draft_complete();

ALTER TABLE public.access_duty_platform_rule_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_platform_rule_drafts_deny_direct ON public.access_duty_platform_rule_drafts;
CREATE POLICY access_duty_platform_rule_drafts_deny_direct ON public.access_duty_platform_rule_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_platform_rule_drafts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.access_duty_platform_rule_drafts TO service_role;

ALTER TABLE public.access_duty_platform_rule_approvals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_platform_rule_approvals_deny_direct ON public.access_duty_platform_rule_approvals;
CREATE POLICY access_duty_platform_rule_approvals_deny_direct ON public.access_duty_platform_rule_approvals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_platform_rule_approvals FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.access_duty_platform_rule_approvals TO service_role;

ALTER TABLE public.access_duty_platform_rule_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_platform_rule_publications_deny_direct ON public.access_duty_platform_rule_publications;
CREATE POLICY access_duty_platform_rule_publications_deny_direct ON public.access_duty_platform_rule_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_platform_rule_publications FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.access_duty_platform_rule_publications TO service_role;

ALTER TABLE public.access_duty_school_rule_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_school_rule_drafts_deny_direct ON public.access_duty_school_rule_drafts;
CREATE POLICY access_duty_school_rule_drafts_deny_direct ON public.access_duty_school_rule_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_school_rule_drafts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.access_duty_school_rule_drafts TO service_role;

ALTER TABLE public.access_duty_school_rule_approvals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_school_rule_approvals_deny_direct ON public.access_duty_school_rule_approvals;
CREATE POLICY access_duty_school_rule_approvals_deny_direct ON public.access_duty_school_rule_approvals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_school_rule_approvals FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.access_duty_school_rule_approvals TO service_role;

ALTER TABLE public.access_duty_school_rule_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_school_rule_publications_deny_direct ON public.access_duty_school_rule_publications;
CREATE POLICY access_duty_school_rule_publications_deny_direct ON public.access_duty_school_rule_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_school_rule_publications FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.access_duty_school_rule_publications TO service_role;

ALTER TABLE public.access_duty_platform_rule_draft_pairs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_platform_rule_draft_pairs_deny_direct ON public.access_duty_platform_rule_draft_pairs;
CREATE POLICY access_duty_platform_rule_draft_pairs_deny_direct ON public.access_duty_platform_rule_draft_pairs
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_platform_rule_draft_pairs FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.access_duty_platform_rule_draft_pairs TO service_role;

ALTER TABLE public.access_duty_school_rule_draft_pairs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_school_rule_draft_pairs_deny_direct ON public.access_duty_school_rule_draft_pairs;
CREATE POLICY access_duty_school_rule_draft_pairs_deny_direct ON public.access_duty_school_rule_draft_pairs
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_school_rule_draft_pairs FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.access_duty_school_rule_draft_pairs TO service_role;

COMMIT;
