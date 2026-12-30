-- Feature 08, audit J124: draft and publication records of profile_cells.
-- Additive: two new, empty tables and append-only triggers; no row is read,
-- rewritten or seeded. Both are platform control-plane data with no tenant
-- (closed class CONTROL_PLANE, as profile_cells itself).
-- Forward recovery: a new migration drops profile_cell_publications and
-- profile_cell_drafts.
-- Scope classes:
--   profile_cell_drafts  CONTROL_PLANE  owner: release authority (feature 08)
--   profile_cell_publications  CONTROL_PLANE  owner: release authority (feature 08)
-- No reviewed closed-catalogue contract is recorded for them yet.
BEGIN;

CREATE TABLE IF NOT EXISTS public.profile_cell_drafts (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_key    varchar(64) NOT NULL,
  base_version   integer NOT NULL CHECK (base_version >= 0),
  cells          jsonb NOT NULL CHECK (jsonb_typeof(cells) = 'array'),
  drafted_by     uuid NOT NULL,
  intent_id      varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (drafted_by, intent_id),
  UNIQUE (id, drafted_by)
);

CREATE TABLE IF NOT EXISTS public.profile_cell_publications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_key     varchar(64) NOT NULL,
  profile_version integer NOT NULL CHECK (profile_version > 0),
  draft_id        uuid NOT NULL,
  drafted_by      uuid NOT NULL,
  published_by    uuid NOT NULL,
  intent_id       varchar(128) NOT NULL,
  request_digest  char(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (draft_id),
  UNIQUE (profile_key, profile_version),
  UNIQUE (published_by, intent_id),
  FOREIGN KEY (draft_id, drafted_by)
    REFERENCES public.profile_cell_drafts (id, drafted_by) ON DELETE RESTRICT,
  CHECK (published_by <> drafted_by)
);

DROP TRIGGER IF EXISTS profile_cell_drafts_append_only ON public.profile_cell_drafts;
CREATE TRIGGER profile_cell_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.profile_cell_drafts
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();
ALTER TABLE public.profile_cell_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS profile_cell_drafts_deny_direct ON public.profile_cell_drafts;
CREATE POLICY profile_cell_drafts_deny_direct ON public.profile_cell_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.profile_cell_drafts FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profile_cell_publications_append_only ON public.profile_cell_publications;
CREATE TRIGGER profile_cell_publications_append_only
  BEFORE UPDATE OR DELETE ON public.profile_cell_publications
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();
ALTER TABLE public.profile_cell_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS profile_cell_publications_deny_direct ON public.profile_cell_publications;
CREATE POLICY profile_cell_publications_deny_direct ON public.profile_cell_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.profile_cell_publications FROM PUBLIC, anon, authenticated;

COMMIT;
