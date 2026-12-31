-- Feature 33 FR-016, FR-020 (feature 79 FR-008): the producer of the redirect
-- allowlist. A version is the complete list of exact origins of one surface.
-- The legacy redirect_allowlist rows are neither changed nor imported; the
-- reader uses them only while a surface has no published version.
-- Additive: two new tables; nothing is seeded.
--
-- No tenant data and no tenant_id; written only by the backend operator path.
--
-- Scope classes (feature 14 FR-014; closed catalogue, server-derived scope):
--   redirect_allowlist_version_drafts  CONTROL_PLANE  owner: platform operations (feature 79); drafts, operator routes only
--   redirect_allowlist_version_publications  CONTROL_PLANE  owner: platform operations (feature 79); approvals, operator routes only
--
-- Restore path: forward recovery. Reversal is a new migration that drops the
-- triggers, then the publications table, then the drafts table; the reader of
-- the reverted build falls back to redirect_allowlist.
BEGIN;

--   redirect_allowlist_version_drafts  CONTROL_PLANE  owner: platform operations (feature 79)
CREATE TABLE IF NOT EXISTS public.redirect_allowlist_version_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  surface VARCHAR(20) NOT NULL CHECK (surface IN ('portal', 'marketing', 'api', 'native')),
  -- Exact origins only: scheme, host and port. Newline-joined so that one
  -- anchored expression covers every element (an empty list allows nothing).
  origins TEXT[] NOT NULL CHECK (
    cardinality(origins) <= 100
    AND array_position(origins, NULL) IS NULL
    AND (
      cardinality(origins) = 0
      OR array_to_string(origins, E'\n') ~
        '^((https://[a-z0-9.-]+|http://(localhost|127\.0\.0\.1))(:[0-9]{1,5})?)(\n((https://[a-z0-9.-]+|http://(localhost|127\.0\.0\.1))(:[0-9]{1,5})?))*$'
    )
  ),
  base_version INTEGER NOT NULL CHECK (base_version >= 0),
  reason VARCHAR(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  drafted_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT redirect_allowlist_version_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT redirect_allowlist_version_drafts_scope_key UNIQUE (id, drafted_by, surface)
);
CREATE INDEX IF NOT EXISTS idx_redirect_allowlist_version_drafts_page
  ON public.redirect_allowlist_version_drafts (surface, created_at DESC, id DESC);

--   redirect_allowlist_version_publications  CONTROL_PLANE  owner: platform operations (feature 79)
CREATE TABLE IF NOT EXISTS public.redirect_allowlist_version_publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id UUID NOT NULL,
  drafted_by UUID NOT NULL,
  approved_by UUID NOT NULL,
  surface VARCHAR(20) NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  reason VARCHAR(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT redirect_allowlist_version_publications_two_people CHECK (approved_by <> drafted_by),
  CONSTRAINT redirect_allowlist_version_publications_draft_key UNIQUE (draft_id),
  CONSTRAINT redirect_allowlist_version_publications_intent_key UNIQUE (intent_id),
  CONSTRAINT redirect_allowlist_version_publications_version_key UNIQUE (surface, version),
  CONSTRAINT redirect_allowlist_version_publications_draft_fk
    FOREIGN KEY (draft_id, drafted_by, surface)
    REFERENCES public.redirect_allowlist_version_drafts (id, drafted_by, surface)
);

DROP TRIGGER IF EXISTS redirect_allowlist_version_drafts_immutable
  ON public.redirect_allowlist_version_drafts;
CREATE TRIGGER redirect_allowlist_version_drafts_immutable
  BEFORE UPDATE OR DELETE ON public.redirect_allowlist_version_drafts
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS redirect_allowlist_version_drafts_no_truncate
  ON public.redirect_allowlist_version_drafts;
CREATE TRIGGER redirect_allowlist_version_drafts_no_truncate
  BEFORE TRUNCATE ON public.redirect_allowlist_version_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS redirect_allowlist_version_publications_immutable
  ON public.redirect_allowlist_version_publications;
CREATE TRIGGER redirect_allowlist_version_publications_immutable
  BEFORE UPDATE OR DELETE ON public.redirect_allowlist_version_publications
  FOR EACH ROW EXECUTE FUNCTION public.bpa_governed_record_reject_change();
DROP TRIGGER IF EXISTS redirect_allowlist_version_publications_no_truncate
  ON public.redirect_allowlist_version_publications;
CREATE TRIGGER redirect_allowlist_version_publications_no_truncate
  BEFORE TRUNCATE ON public.redirect_allowlist_version_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_governed_record_reject_change();

ALTER TABLE public.redirect_allowlist_version_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.redirect_allowlist_version_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.redirect_allowlist_version_drafts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.redirect_allowlist_version_publications FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS redirect_allowlist_version_drafts_deny_direct ON public.redirect_allowlist_version_drafts;
CREATE POLICY redirect_allowlist_version_drafts_deny_direct ON public.redirect_allowlist_version_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS redirect_allowlist_version_publications_deny_direct ON public.redirect_allowlist_version_publications;
CREATE POLICY redirect_allowlist_version_publications_deny_direct ON public.redirect_allowlist_version_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
