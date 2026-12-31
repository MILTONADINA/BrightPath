-- Feature 08 FR-010: the governed profile cell lifecycle (J124).
-- Additive only. New CONTROL_PLANE tables (platform scope, no tenant column,
-- reached only by the NestJS backend as service_role; no client grant), and
-- append-only guards on profile_cells, which no production code writes yet.
--
-- Forward recovery: every object here is new. To withdraw the feature, ship a
-- new migration that drops the triggers profile_cells_append_only and
-- profile_cells_no_truncate, then the tables profile_cell_publications,
-- profile_cell_draft_cells and profile_cell_drafts (export their rows first; published cells stay in
-- profile_cells). A wrong publication is corrected by publishing a new version,
-- never by editing rows.
--
-- Scope classes (closed catalogue; no tenant column, server-derived platform scope):
--   profile_cell_drafts        CONTROL_PLANE  owner: release authority (feature 08); backend only
--   profile_cell_publications  CONTROL_PLANE  owner: release authority (feature 08); backend only
--   profile_cell_draft_cells   CONTROL_PLANE  owner: release authority (feature 08); backend only

--   profile_cell_drafts  CONTROL_PLANE  owner: release authority (feature 08)
CREATE TABLE IF NOT EXISTS public.profile_cell_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_key varchar(64) NOT NULL,
  base_version integer NOT NULL CHECK (base_version >= 0),
  cell_count integer NOT NULL CHECK (cell_count BETWEEN 1 AND 500),
  reason varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  drafted_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profile_cell_drafts_intent_key UNIQUE (intent_id),
  CONSTRAINT profile_cell_drafts_author_key UNIQUE (id, profile_key, drafted_by),
  CONSTRAINT profile_cell_drafts_cell_count_key UNIQUE (id, cell_count)
);
CREATE INDEX IF NOT EXISTS idx_profile_cell_drafts_key_created
  ON public.profile_cell_drafts (profile_key, created_at DESC);

--   profile_cell_draft_cells  CONTROL_PLANE  owner: release authority (feature 08)
-- One proposed cell per row. The draft holds the number of cells and each row
-- takes one numbered position within it, so a draft written with all its
-- positions can take no further cell.
CREATE TABLE IF NOT EXISTS public.profile_cell_draft_cells (
  draft_id uuid NOT NULL,
  cell_count integer NOT NULL,
  position integer NOT NULL,
  dimension varchar(32) NOT NULL CHECK (dimension IN ('country', 'institution', 'locale', 'device', 'identity', 'provider', 'journey', 'data_owner')),
  subject varchar(64) NOT NULL,
  label varchar(128) NOT NULL,
  status varchar(16) NOT NULL CHECK (status IN ('EVIDENCED', 'UNAVAILABLE', 'PLANNED')),
  evidence_ref varchar(256),
  owner varchar(128),
  CONSTRAINT profile_cell_draft_cells_pkey PRIMARY KEY (draft_id, position),
  CONSTRAINT profile_cell_draft_cells_cell_key UNIQUE (draft_id, dimension, subject),
  CONSTRAINT profile_cell_draft_cells_position CHECK (position BETWEEN 1 AND cell_count),
  CONSTRAINT profile_cell_draft_cells_draft_fk FOREIGN KEY (draft_id, cell_count)
    REFERENCES public.profile_cell_drafts (id, cell_count) ON DELETE RESTRICT
);

--   profile_cell_publications  CONTROL_PLANE  owner: release authority (feature 08)
CREATE TABLE IF NOT EXISTS public.profile_cell_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id uuid NOT NULL,
  profile_key varchar(64) NOT NULL,
  profile_version integer NOT NULL CHECK (profile_version > 0),
  supersedes_version integer CHECK (supersedes_version > 0),
  effective_from timestamptz NOT NULL,
  drafted_by uuid NOT NULL,
  approved_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  request_digest char(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profile_cell_publications_two_people CHECK (approved_by <> drafted_by),
  CONSTRAINT profile_cell_publications_draft_key UNIQUE (draft_id),
  CONSTRAINT profile_cell_publications_intent_key UNIQUE (intent_id),
  CONSTRAINT profile_cell_publications_version_key UNIQUE (profile_key, profile_version),
  CONSTRAINT profile_cell_publications_draft_fk FOREIGN KEY (draft_id, profile_key, drafted_by)
    REFERENCES public.profile_cell_drafts (id, profile_key, drafted_by) ON DELETE RESTRICT
);

DROP TRIGGER IF EXISTS profile_cell_drafts_append_only ON public.profile_cell_drafts;
CREATE TRIGGER profile_cell_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.profile_cell_drafts
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();
DROP TRIGGER IF EXISTS profile_cell_drafts_no_truncate ON public.profile_cell_drafts;
CREATE TRIGGER profile_cell_drafts_no_truncate
  BEFORE TRUNCATE ON public.profile_cell_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

DROP TRIGGER IF EXISTS profile_cell_draft_cells_append_only ON public.profile_cell_draft_cells;
CREATE TRIGGER profile_cell_draft_cells_append_only
  BEFORE UPDATE OR DELETE ON public.profile_cell_draft_cells
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();
DROP TRIGGER IF EXISTS profile_cell_draft_cells_no_truncate ON public.profile_cell_draft_cells;
CREATE TRIGGER profile_cell_draft_cells_no_truncate
  BEFORE TRUNCATE ON public.profile_cell_draft_cells
  FOR EACH STATEMENT EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

-- A draft is saved whole: at commit it holds every row it declares. A short
-- published draft would otherwise be unreadable to whoever applies it.
CREATE OR REPLACE FUNCTION public.bp_profile_cell_draft_complete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  declared integer;
  held bigint;
BEGIN
  declared := NEW.cell_count;
  SELECT count(*) INTO held FROM public.profile_cell_draft_cells c
   WHERE c.draft_id = NEW.id;
  IF held <> declared THEN
    RAISE EXCEPTION 'incomplete draft: % of % rows saved', held, declared
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_profile_cell_draft_complete() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profile_cell_drafts_complete ON public.profile_cell_drafts;
CREATE CONSTRAINT TRIGGER profile_cell_drafts_complete
  AFTER INSERT ON public.profile_cell_drafts
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.bp_profile_cell_draft_complete();

DROP TRIGGER IF EXISTS profile_cell_publications_append_only ON public.profile_cell_publications;
CREATE TRIGGER profile_cell_publications_append_only
  BEFORE UPDATE OR DELETE ON public.profile_cell_publications
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();
DROP TRIGGER IF EXISTS profile_cell_publications_no_truncate ON public.profile_cell_publications;
CREATE TRIGGER profile_cell_publications_no_truncate
  BEFORE TRUNCATE ON public.profile_cell_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

DROP TRIGGER IF EXISTS profile_cells_append_only ON public.profile_cells;
CREATE TRIGGER profile_cells_append_only
  BEFORE UPDATE OR DELETE ON public.profile_cells
  FOR EACH ROW EXECUTE FUNCTION public.cohort_profiles_append_only_guard();
DROP TRIGGER IF EXISTS profile_cells_no_truncate ON public.profile_cells;
CREATE TRIGGER profile_cells_no_truncate
  BEFORE TRUNCATE ON public.profile_cells
  FOR EACH STATEMENT EXECUTE FUNCTION public.cohort_profiles_append_only_guard();

ALTER TABLE public.profile_cell_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profile_cell_drafts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.profile_cell_drafts TO service_role;
DROP POLICY IF EXISTS profile_cell_drafts_deny_direct ON public.profile_cell_drafts;
CREATE POLICY profile_cell_drafts_deny_direct ON public.profile_cell_drafts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.profile_cell_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profile_cell_publications FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.profile_cell_publications TO service_role;
DROP POLICY IF EXISTS profile_cell_publications_deny_direct ON public.profile_cell_publications;
CREATE POLICY profile_cell_publications_deny_direct ON public.profile_cell_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.profile_cell_draft_cells ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profile_cell_draft_cells FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.profile_cell_draft_cells TO service_role;
DROP POLICY IF EXISTS profile_cell_draft_cells_deny_direct ON public.profile_cell_draft_cells;
CREATE POLICY profile_cell_draft_cells_deny_direct ON public.profile_cell_draft_cells
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
