-- Feature 89 FR-021 (J086, PROVISIONAL): an offering names the published
-- university course (J103), is drafted and published by two people, and a
-- section mapping takes effect only after a second person confirms it.
-- Provisional version number: renumbered at landing.
BEGIN;

ALTER TABLE public.course_offerings
  ADD COLUMN IF NOT EXISTS university_course_id uuid
    REFERENCES public.university_courses (id),
  ADD COLUMN IF NOT EXISTS published_by uuid,
  ADD COLUMN IF NOT EXISTS published_at timestamptz;
-- A new offering has no legacy course. Nothing existing is backfilled.
ALTER TABLE public.course_offerings ALTER COLUMN course_id DROP NOT NULL;
ALTER TABLE public.course_offerings
  ADD CONSTRAINT course_offerings_names_a_course
    CHECK (course_id IS NOT NULL OR university_course_id IS NOT NULL),
  ADD CONSTRAINT course_offerings_publication_facts
    CHECK ((published_at IS NULL) = (published_by IS NULL)
      AND (published_at IS NULL
        OR (university_course_id IS NOT NULL AND organization_id IS NOT NULL)));

CREATE TABLE IF NOT EXISTS public.course_offering_drafts (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  university_course_id uuid NOT NULL REFERENCES public.university_courses(id) ON DELETE CASCADE,
  academic_year_id     uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  semester             integer NOT NULL CHECK (semester BETWEEN 1 AND 3),
  target_offering_id   uuid REFERENCES public.course_offerings(id) ON DELETE CASCADE,
  state                varchar(16) NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published')),
  revision             integer NOT NULL DEFAULT 1,
  editor_ids           uuid[] NOT NULL CHECK (cardinality(editor_ids) > 0),
  published_by         uuid,
  published_at         timestamptz,
  offering_id          uuid REFERENCES public.course_offerings(id) ON DELETE CASCADE,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT course_offering_drafts_second_person
    CHECK (published_by IS NULL OR NOT (published_by = ANY (editor_ids))),
  CONSTRAINT course_offering_drafts_publication_facts
    CHECK ((state = 'published') = (published_by IS NOT NULL AND published_at IS NOT NULL AND offering_id IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS course_offering_drafts_open_key
  ON public.course_offering_drafts (tenant_id, university_course_id, academic_year_id, semester)
  WHERE state = 'draft';
CREATE UNIQUE INDEX IF NOT EXISTS course_offering_drafts_open_target_key
  ON public.course_offering_drafts (tenant_id, target_offering_id)
  WHERE state = 'draft' AND target_offering_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS course_offering_drafts_school_idx
  ON public.course_offering_drafts (tenant_id, organization_id, state, id);

ALTER TABLE public.tertiary_offering_section_mappings
  ADD COLUMN IF NOT EXISTS confirmed_by uuid,
  ADD COLUMN IF NOT EXISTS confirmed_at timestamptz;
ALTER TABLE public.tertiary_offering_section_mappings
  ADD CONSTRAINT tertiary_offering_section_mappings_second_person
    CHECK ((confirmed_at IS NULL) = (confirmed_by IS NULL)
      AND (confirmed_by IS NULL OR confirmed_by <> created_by));

CREATE TABLE IF NOT EXISTS public.tertiary_offering_act_intents (
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  intent_id       varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  actor_id        uuid NOT NULL,
  organization_id uuid NOT NULL,
  act             varchar(48) NOT NULL,
  content_digest  varchar(64) NOT NULL,
  result_id       uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, intent_id)
);

ALTER TABLE public.course_offering_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tertiary_offering_act_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.course_offering_drafts, public.tertiary_offering_act_intents FROM anon, authenticated;

DROP POLICY IF EXISTS course_offering_drafts_deny_direct ON public.course_offering_drafts;
CREATE POLICY course_offering_drafts_deny_direct ON public.course_offering_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS tertiary_offering_act_intents_deny_direct ON public.tertiary_offering_act_intents;
CREATE POLICY tertiary_offering_act_intents_deny_direct ON public.tertiary_offering_act_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
