-- Feature 24, audit J127: the lifecycle of jurisdiction_profiles
-- (features/feature-24-locale-policy.md, LC-001..LC-006).
--
-- Additive: one unique index, three new, empty tables and append-only triggers.
-- No existing row is read, rewritten or imported, and no country, matrix or
-- period is seeded. Platform control-plane data about one tenant: tenant_id on
-- every row, no school column; RLS enabled, client roles denied and revoked.
--
-- Forward recovery: nothing here is destructive. To take the lifecycle out, add
-- a new migration that drops locale_policy_jurisdiction_intents,
-- jurisdiction_profile_publications and
-- jurisdiction_profile_drafts, the function bp_locale_tenant_intent_guard(),
-- the triggers
-- trg_locale_jurisdiction_profiles_append_only and
-- trg_locale_jurisdiction_profiles_no_truncate, and the index
-- jurisdiction_profiles_tenant_scope_key. Published profile rows stay.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS jurisdiction_profiles_tenant_scope_key
  ON public.jurisdiction_profiles (tenant_id, id);

CREATE TABLE IF NOT EXISTS public.jurisdiction_profile_drafts (
  id                         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  country_code               varchar(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  matrix_version             varchar(50) NOT NULL CHECK (length(btrim(matrix_version)) > 0),
  rights_deadline_policy_ref varchar(200) NOT NULL CHECK (length(btrim(rights_deadline_policy_ref)) > 0),
  retention_policy_ref       varchar(200) NOT NULL CHECK (length(btrim(retention_policy_ref)) > 0),
  supersedes_profile_id      uuid,
  effective_from             timestamptz NOT NULL,
  reason                     varchar(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  drafted_by                 uuid NOT NULL,
  created_at                 timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT jurisdiction_profile_drafts_author_key UNIQUE (tenant_id, id, drafted_by),
  CONSTRAINT jurisdiction_profile_drafts_base_fk FOREIGN KEY (tenant_id, supersedes_profile_id)
    REFERENCES public.jurisdiction_profiles (tenant_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS public.jurisdiction_profile_publications (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  profile_id            uuid NOT NULL,
  draft_id              uuid NOT NULL,
  supersedes_profile_id uuid,
  effective_from        timestamptz NOT NULL,
  decision_ref          varchar(200) NOT NULL CHECK (length(btrim(decision_ref)) > 0),
  drafted_by            uuid NOT NULL,
  published_by          uuid NOT NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT jurisdiction_profile_publications_profile_key UNIQUE (profile_id),
  CONSTRAINT jurisdiction_profile_publications_draft_key UNIQUE (draft_id),
  CONSTRAINT jurisdiction_profile_publications_supersedes_key UNIQUE (supersedes_profile_id),
  CONSTRAINT jurisdiction_profile_publications_profile_fk FOREIGN KEY (tenant_id, profile_id)
    REFERENCES public.jurisdiction_profiles (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT jurisdiction_profile_publications_base_fk FOREIGN KEY (tenant_id, supersedes_profile_id)
    REFERENCES public.jurisdiction_profiles (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT jurisdiction_profile_publications_draft_fk FOREIGN KEY (tenant_id, draft_id, drafted_by)
    REFERENCES public.jurisdiction_profile_drafts (tenant_id, id, drafted_by) ON DELETE RESTRICT,
  -- LC-002: the drafter never publishes.
  CONSTRAINT jurisdiction_profile_publications_separation_check
    CHECK (published_by <> drafted_by)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_jurisdiction_profile_publications_first
  ON public.jurisdiction_profile_publications (tenant_id)
  WHERE supersedes_profile_id IS NULL;

-- LC-007: the stored intent of a jurisdiction write lives with its tenant.
CREATE TABLE IF NOT EXISTS public.locale_policy_jurisdiction_intents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  actor_id      uuid NOT NULL,
  operation     text NOT NULL CHECK (operation IN ('LOCALE_JURISDICTION_DRAFT', 'LOCALE_JURISDICTION_PUBLISH')),
  intent_id     varchar(128) NOT NULL,
  effect_digest varchar(64) NOT NULL,
  record_id     uuid NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT locale_policy_jurisdiction_intents_key
    UNIQUE (tenant_id, actor_id, operation, intent_id)
);

-- LC-007: an intent leaves only with its tenant. The cascade runs after the
-- tenants row is deleted, so this transaction no longer sees it; every other
-- delete, and every update, is refused.
CREATE OR REPLACE FUNCTION public.bp_locale_tenant_intent_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.tenants AS tenant WHERE tenant.id = OLD.tenant_id
    ) THEN
      RETURN OLD;
    END IF;
  END IF;
  RAISE EXCEPTION 'locale.append_only' USING ERRCODE = 'check_violation';
END;
$$;
REVOKE ALL ON FUNCTION public.bp_locale_tenant_intent_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_locale_jurisdiction_intents_append_only ON public.locale_policy_jurisdiction_intents;
CREATE TRIGGER trg_locale_jurisdiction_intents_append_only
  BEFORE UPDATE OR DELETE ON public.locale_policy_jurisdiction_intents
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_tenant_intent_guard();
DROP TRIGGER IF EXISTS trg_locale_jurisdiction_intents_no_truncate ON public.locale_policy_jurisdiction_intents;
CREATE TRIGGER trg_locale_jurisdiction_intents_no_truncate
  BEFORE TRUNCATE ON public.locale_policy_jurisdiction_intents
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

ALTER TABLE public.locale_policy_jurisdiction_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS locale_policy_jurisdiction_intents_deny_direct ON public.locale_policy_jurisdiction_intents;
CREATE POLICY locale_policy_jurisdiction_intents_deny_direct ON public.locale_policy_jurisdiction_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.locale_policy_jurisdiction_intents FROM PUBLIC, anon, authenticated;

-- LC-001: append-only in the database.
DROP TRIGGER IF EXISTS trg_locale_jurisdiction_drafts_append_only ON public.jurisdiction_profile_drafts;
CREATE TRIGGER trg_locale_jurisdiction_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.jurisdiction_profile_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();
DROP TRIGGER IF EXISTS trg_locale_jurisdiction_drafts_no_truncate ON public.jurisdiction_profile_drafts;
CREATE TRIGGER trg_locale_jurisdiction_drafts_no_truncate
  BEFORE TRUNCATE ON public.jurisdiction_profile_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

DROP TRIGGER IF EXISTS trg_locale_jurisdiction_publications_append_only ON public.jurisdiction_profile_publications;
CREATE TRIGGER trg_locale_jurisdiction_publications_append_only
  BEFORE UPDATE OR DELETE ON public.jurisdiction_profile_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();
DROP TRIGGER IF EXISTS trg_locale_jurisdiction_publications_no_truncate ON public.jurisdiction_profile_publications;
CREATE TRIGGER trg_locale_jurisdiction_publications_no_truncate
  BEFORE TRUNCATE ON public.jurisdiction_profile_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

DROP TRIGGER IF EXISTS trg_locale_jurisdiction_profiles_append_only ON public.jurisdiction_profiles;
CREATE TRIGGER trg_locale_jurisdiction_profiles_append_only
  BEFORE UPDATE OR DELETE ON public.jurisdiction_profiles
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();
DROP TRIGGER IF EXISTS trg_locale_jurisdiction_profiles_no_truncate ON public.jurisdiction_profiles;
CREATE TRIGGER trg_locale_jurisdiction_profiles_no_truncate
  BEFORE TRUNCATE ON public.jurisdiction_profiles
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

ALTER TABLE public.jurisdiction_profile_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS jurisdiction_profile_drafts_deny_direct ON public.jurisdiction_profile_drafts;
CREATE POLICY jurisdiction_profile_drafts_deny_direct ON public.jurisdiction_profile_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.jurisdiction_profile_drafts FROM PUBLIC, anon, authenticated;

ALTER TABLE public.jurisdiction_profile_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS jurisdiction_profile_publications_deny_direct ON public.jurisdiction_profile_publications;
CREATE POLICY jurisdiction_profile_publications_deny_direct ON public.jurisdiction_profile_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.jurisdiction_profile_publications FROM PUBLIC, anon, authenticated;

COMMIT;
