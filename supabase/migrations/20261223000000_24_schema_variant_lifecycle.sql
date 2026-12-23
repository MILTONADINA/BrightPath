-- Feature 24, audit J126: the lifecycle of institution_schema_variants
-- (features/feature-24-locale-policy.md, LC-001..LC-006).
--
-- Additive: three new, empty tables and append-only triggers. No existing row is
-- read, rewritten or imported. All three tables are platform control-plane data
-- (closed catalogue: no tenant_id), reached only by the backend: RLS enabled,
-- client roles denied and revoked.
--
-- Forward recovery: nothing here is destructive. If the lifecycle must be taken
-- out, add a new migration that drops, in this order,
-- locale_policy_control_intents, institution_schema_variant_publications and
-- institution_schema_variant_drafts, and the triggers
-- trg_locale_schema_variants_append_only and trg_locale_schema_variants_no_truncate.
-- Published variant rows stay.
--
-- Scope classes (closed, no tenant_id, server-derived scope):
--   institution_schema_variant_drafts  PLATFORM_CATALOGUE  owner: platform operations (feature 24)
--   institution_schema_variant_publications  PLATFORM_CATALOGUE  owner: platform operations (feature 24)
--   locale_policy_control_intents  CONTROL_PLANE  owner: platform operations (feature 24)
BEGIN;

CREATE TABLE IF NOT EXISTS public.institution_schema_variant_drafts (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind                  text NOT NULL CHECK (kind IN ('curriculum', 'calendar', 'accreditor')),
  code                  varchar(50) NOT NULL CHECK (length(btrim(code)) > 0),
  name                  varchar(255) NOT NULL CHECK (length(btrim(name)) > 0),
  version               varchar(50) NOT NULL CHECK (length(btrim(version)) > 0),
  institution_types     text[] NOT NULL CHECK (cardinality(institution_types) >= 1),
  availability          text NOT NULL CHECK (availability IN ('admitted', 'unavailable')),
  supersedes_variant_id uuid REFERENCES public.institution_schema_variants(id) ON DELETE RESTRICT,
  effective_from        timestamptz NOT NULL,
  reason                varchar(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  drafted_by            uuid NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institution_schema_variant_drafts_author_key UNIQUE (id, drafted_by)
);

CREATE TABLE IF NOT EXISTS public.institution_schema_variant_publications (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id            uuid NOT NULL REFERENCES public.institution_schema_variants(id) ON DELETE RESTRICT,
  draft_id              uuid NOT NULL,
  kind                  text NOT NULL,
  code                  varchar(50) NOT NULL,
  supersedes_variant_id uuid REFERENCES public.institution_schema_variants(id) ON DELETE RESTRICT,
  effective_from        timestamptz NOT NULL,
  decision_ref          varchar(200) NOT NULL CHECK (length(btrim(decision_ref)) > 0),
  drafted_by            uuid NOT NULL,
  published_by          uuid NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institution_schema_variant_publications_variant_key UNIQUE (variant_id),
  CONSTRAINT institution_schema_variant_publications_draft_key UNIQUE (draft_id),
  -- One successor per version: a line never forks.
  CONSTRAINT institution_schema_variant_publications_supersedes_key UNIQUE (supersedes_variant_id),
  CONSTRAINT institution_schema_variant_publications_draft_fk FOREIGN KEY (draft_id, drafted_by)
    REFERENCES public.institution_schema_variant_drafts (id, drafted_by) ON DELETE RESTRICT,
  -- LC-002: the drafter never publishes.
  CONSTRAINT institution_schema_variant_publications_separation_check
    CHECK (published_by <> drafted_by)
);
-- One first publication per line, so two concurrent firsts cannot both commit.
CREATE UNIQUE INDEX IF NOT EXISTS uq_institution_schema_variant_publications_first
  ON public.institution_schema_variant_publications (kind, code)
  WHERE supersedes_variant_id IS NULL;

-- LC-007: platform-wide writes only. A write about one tenant is stored in a
-- tenant-scoped table, and the CHECK below keeps it out of this one.
CREATE TABLE IF NOT EXISTS public.locale_policy_control_intents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id      uuid NOT NULL,
  operation     text NOT NULL CHECK (operation IN ('LOCALE_VARIANT_DRAFT', 'LOCALE_VARIANT_PUBLISH')),
  intent_id     varchar(128) NOT NULL,
  effect_digest varchar(64) NOT NULL,
  record_id     uuid NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT locale_policy_control_intents_key UNIQUE (actor_id, operation, intent_id)
);

-- LC-001: append-only, in the database, for the drafts, the publications, the
-- published variants and the stored intents.
DROP TRIGGER IF EXISTS trg_locale_schema_variant_drafts_append_only ON public.institution_schema_variant_drafts;
CREATE TRIGGER trg_locale_schema_variant_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.institution_schema_variant_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();
DROP TRIGGER IF EXISTS trg_locale_schema_variant_drafts_no_truncate ON public.institution_schema_variant_drafts;
CREATE TRIGGER trg_locale_schema_variant_drafts_no_truncate
  BEFORE TRUNCATE ON public.institution_schema_variant_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

DROP TRIGGER IF EXISTS trg_locale_schema_variant_publications_append_only ON public.institution_schema_variant_publications;
CREATE TRIGGER trg_locale_schema_variant_publications_append_only
  BEFORE UPDATE OR DELETE ON public.institution_schema_variant_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();
DROP TRIGGER IF EXISTS trg_locale_schema_variant_publications_no_truncate ON public.institution_schema_variant_publications;
CREATE TRIGGER trg_locale_schema_variant_publications_no_truncate
  BEFORE TRUNCATE ON public.institution_schema_variant_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

DROP TRIGGER IF EXISTS trg_locale_control_intents_append_only ON public.locale_policy_control_intents;
CREATE TRIGGER trg_locale_control_intents_append_only
  BEFORE UPDATE OR DELETE ON public.locale_policy_control_intents
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();
DROP TRIGGER IF EXISTS trg_locale_control_intents_no_truncate ON public.locale_policy_control_intents;
CREATE TRIGGER trg_locale_control_intents_no_truncate
  BEFORE TRUNCATE ON public.locale_policy_control_intents
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

DROP TRIGGER IF EXISTS trg_locale_schema_variants_append_only ON public.institution_schema_variants;
CREATE TRIGGER trg_locale_schema_variants_append_only
  BEFORE UPDATE OR DELETE ON public.institution_schema_variants
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();
DROP TRIGGER IF EXISTS trg_locale_schema_variants_no_truncate ON public.institution_schema_variants;
CREATE TRIGGER trg_locale_schema_variants_no_truncate
  BEFORE TRUNCATE ON public.institution_schema_variants
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

ALTER TABLE public.institution_schema_variant_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS institution_schema_variant_drafts_deny_direct ON public.institution_schema_variant_drafts;
CREATE POLICY institution_schema_variant_drafts_deny_direct ON public.institution_schema_variant_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.institution_schema_variant_drafts FROM PUBLIC, anon, authenticated;

ALTER TABLE public.institution_schema_variant_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS institution_schema_variant_publications_deny_direct ON public.institution_schema_variant_publications;
CREATE POLICY institution_schema_variant_publications_deny_direct ON public.institution_schema_variant_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.institution_schema_variant_publications FROM PUBLIC, anon, authenticated;

ALTER TABLE public.locale_policy_control_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS locale_policy_control_intents_deny_direct ON public.locale_policy_control_intents;
CREATE POLICY locale_policy_control_intents_deny_direct ON public.locale_policy_control_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.locale_policy_control_intents FROM PUBLIC, anon, authenticated;

COMMIT;
