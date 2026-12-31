-- Feature 89 FR-021 (J086, PROVISIONAL): which class section a course offering
-- of a school is taught in. A mapping is ended, never changed or deleted.
-- Review declarations (gate 73)
-- Restore path: additive. One new table and one unique index on class_sections
--   (id is already its primary key, so no row can fail it). Reversal is a new
--   migration that drops tertiary_offering_section_mappings, then
--   class_sections_id_tenant_key. Mappings made since apply are lost by it.
-- End of review declarations.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS class_sections_id_tenant_key
  ON public.class_sections (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.tertiary_offering_section_mappings (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offering_id      uuid NOT NULL,
  class_section_id uuid NOT NULL,
  created_by       uuid NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  intent_id        varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  ended_by         uuid,
  ended_at         timestamptz,
  end_intent_id    varchar(128),
  -- The offering's tenant and school are checked by the backend write.
  CONSTRAINT tertiary_offering_section_mappings_offering_fk
    FOREIGN KEY (offering_id) REFERENCES public.course_offerings (id) ON DELETE CASCADE,
  CONSTRAINT tertiary_offering_section_mappings_section_fk
    FOREIGN KEY (class_section_id, tenant_id)
    REFERENCES public.class_sections (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT tertiary_offering_section_mappings_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_offering_section_mappings_end_facts
    CHECK ((ended_at IS NULL) = (ended_by IS NULL) AND (ended_at IS NULL) = (end_intent_id IS NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS tertiary_offering_section_mappings_in_force_key
  ON public.tertiary_offering_section_mappings (tenant_id, offering_id, class_section_id)
  WHERE ended_at IS NULL;

CREATE INDEX IF NOT EXISTS tertiary_offering_section_mappings_school_idx
  ON public.tertiary_offering_section_mappings (tenant_id, organization_id, id);

ALTER TABLE public.tertiary_offering_section_mappings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_offering_section_mappings_deny_direct ON public.tertiary_offering_section_mappings;
CREATE POLICY tertiary_offering_section_mappings_deny_direct ON public.tertiary_offering_section_mappings
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
