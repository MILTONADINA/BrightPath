-- Feature 24, audit J128: the lifecycle of privacy_legal_holds
-- (features/feature-24-locale-policy.md, LC-001..LC-006).
--
-- Additive: one unique index, three new, empty tables and append-only triggers.
-- No existing row is read, rewritten or imported, and no hold, ground, authority
-- or period is seeded. School data: tenant_id and the leaf organization_id on
-- every row with composite same-scope foreign keys; RLS enabled, client roles
-- denied and revoked. The existing guard on privacy_legal_holds is unchanged:
-- its one permitted update stays the recording of a release.
--
-- Forward recovery: nothing here is destructive. To take the lifecycle out, add
-- a new migration that drops privacy_legal_hold_lifts,
-- privacy_legal_hold_publications, privacy_legal_hold_drafts, the trigger
-- trg_locale_legal_holds_no_truncate and the index
-- privacy_legal_holds_placer_key. Holds and their release stamps stay.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS privacy_legal_holds_placer_key
  ON public.privacy_legal_holds (tenant_id, organization_id, id, created_by);

CREATE TABLE IF NOT EXISTS public.privacy_legal_hold_drafts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  subject_ref        uuid NOT NULL,
  ground             varchar(200) NOT NULL CHECK (length(btrim(ground)) > 0),
  authority          varchar(200) NOT NULL CHECK (length(btrim(authority)) > 0),
  expires_at         timestamptz,
  supersedes_hold_id uuid REFERENCES public.privacy_legal_holds(id) ON DELETE RESTRICT,
  reason             varchar(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  drafted_by         uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT privacy_legal_hold_drafts_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT privacy_legal_hold_drafts_author_key
    UNIQUE (tenant_id, organization_id, id, drafted_by),
  CONSTRAINT privacy_legal_hold_drafts_subject_check CHECK (drafted_by <> subject_ref)
);

CREATE TABLE IF NOT EXISTS public.privacy_legal_hold_publications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  hold_id         uuid NOT NULL,
  draft_id        uuid NOT NULL,
  drafted_by      uuid NOT NULL,
  published_by    uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT privacy_legal_hold_publications_hold_key UNIQUE (hold_id),
  CONSTRAINT privacy_legal_hold_publications_draft_key UNIQUE (draft_id),
  -- The hold's creator is its placer: the publisher.
  CONSTRAINT privacy_legal_hold_publications_hold_fk
    FOREIGN KEY (tenant_id, organization_id, hold_id, published_by)
    REFERENCES public.privacy_legal_holds (tenant_id, organization_id, id, created_by) ON DELETE RESTRICT,
  CONSTRAINT privacy_legal_hold_publications_draft_fk
    FOREIGN KEY (tenant_id, organization_id, draft_id, drafted_by)
    REFERENCES public.privacy_legal_hold_drafts (tenant_id, organization_id, id, drafted_by) ON DELETE RESTRICT,
  CONSTRAINT privacy_legal_hold_publications_separation_check
    CHECK (published_by <> drafted_by)
);

CREATE TABLE IF NOT EXISTS public.privacy_legal_hold_lifts (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL,
  hold_id             uuid NOT NULL,
  placed_by           uuid NOT NULL,
  lifted_by           uuid NOT NULL,
  reason              varchar(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  evidence_ref        varchar(200) NOT NULL CHECK (length(btrim(evidence_ref)) > 0),
  replaced_by_hold_id uuid REFERENCES public.privacy_legal_holds(id) ON DELETE RESTRICT,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT privacy_legal_hold_lifts_hold_key UNIQUE (hold_id),
  CONSTRAINT privacy_legal_hold_lifts_hold_fk
    FOREIGN KEY (tenant_id, organization_id, hold_id, placed_by)
    REFERENCES public.privacy_legal_holds (tenant_id, organization_id, id, created_by) ON DELETE RESTRICT,
  -- LC-005: the placer never lifts.
  CONSTRAINT privacy_legal_hold_lifts_separation_check CHECK (lifted_by <> placed_by)
);

CREATE INDEX IF NOT EXISTS idx_privacy_legal_hold_publications_scope
  ON public.privacy_legal_hold_publications (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_privacy_legal_hold_lifts_scope
  ON public.privacy_legal_hold_lifts (tenant_id, organization_id);

-- LC-001: append-only in the database. privacy_legal_holds keeps its own row
-- guard (20261110124451); only its TRUNCATE was open.
DROP TRIGGER IF EXISTS trg_locale_legal_hold_drafts_append_only ON public.privacy_legal_hold_drafts;
CREATE TRIGGER trg_locale_legal_hold_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.privacy_legal_hold_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();
DROP TRIGGER IF EXISTS trg_locale_legal_hold_drafts_no_truncate ON public.privacy_legal_hold_drafts;
CREATE TRIGGER trg_locale_legal_hold_drafts_no_truncate
  BEFORE TRUNCATE ON public.privacy_legal_hold_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

DROP TRIGGER IF EXISTS trg_locale_legal_hold_publications_append_only ON public.privacy_legal_hold_publications;
CREATE TRIGGER trg_locale_legal_hold_publications_append_only
  BEFORE UPDATE OR DELETE ON public.privacy_legal_hold_publications
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();
DROP TRIGGER IF EXISTS trg_locale_legal_hold_publications_no_truncate ON public.privacy_legal_hold_publications;
CREATE TRIGGER trg_locale_legal_hold_publications_no_truncate
  BEFORE TRUNCATE ON public.privacy_legal_hold_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

DROP TRIGGER IF EXISTS trg_locale_legal_hold_lifts_append_only ON public.privacy_legal_hold_lifts;
CREATE TRIGGER trg_locale_legal_hold_lifts_append_only
  BEFORE UPDATE OR DELETE ON public.privacy_legal_hold_lifts
  FOR EACH ROW EXECUTE FUNCTION public.bp_locale_append_only_guard();
DROP TRIGGER IF EXISTS trg_locale_legal_hold_lifts_no_truncate ON public.privacy_legal_hold_lifts;
CREATE TRIGGER trg_locale_legal_hold_lifts_no_truncate
  BEFORE TRUNCATE ON public.privacy_legal_hold_lifts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

DROP TRIGGER IF EXISTS trg_locale_legal_holds_no_truncate ON public.privacy_legal_holds;
CREATE TRIGGER trg_locale_legal_holds_no_truncate
  BEFORE TRUNCATE ON public.privacy_legal_holds
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_locale_append_only_guard();

ALTER TABLE public.privacy_legal_hold_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS privacy_legal_hold_drafts_deny_direct ON public.privacy_legal_hold_drafts;
CREATE POLICY privacy_legal_hold_drafts_deny_direct ON public.privacy_legal_hold_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.privacy_legal_hold_drafts FROM PUBLIC, anon, authenticated;

ALTER TABLE public.privacy_legal_hold_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS privacy_legal_hold_publications_deny_direct ON public.privacy_legal_hold_publications;
CREATE POLICY privacy_legal_hold_publications_deny_direct ON public.privacy_legal_hold_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.privacy_legal_hold_publications FROM PUBLIC, anon, authenticated;

ALTER TABLE public.privacy_legal_hold_lifts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS privacy_legal_hold_lifts_deny_direct ON public.privacy_legal_hold_lifts;
CREATE POLICY privacy_legal_hold_lifts_deny_direct ON public.privacy_legal_hold_lifts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.privacy_legal_hold_lifts FROM PUBLIC, anon, authenticated;

COMMIT;
