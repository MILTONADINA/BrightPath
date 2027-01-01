-- Feature 96 FR-013: every accepted draft, publication and end of a
-- cohort-to-section link stores its intent with the person, school, act and
-- content, so one intent id never answers another request.
-- Nothing existing is altered: links written before this table have no intent.
-- Forward recovery: the table is new. To withdraw it, ship a later migration
-- that removes cohort_section_link_intents.
BEGIN;

CREATE TABLE public.cohort_section_link_intents (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  intent_id       uuid NOT NULL,
  act             text NOT NULL CHECK (act IN ('draft', 'publish', 'end')),
  actor_id        uuid NOT NULL,
  link_id         uuid NOT NULL,
  content_digest  text NOT NULL CHECK (btrim(content_digest) <> ''),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cohort_section_link_intents_scope_key
    UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT cohort_section_link_intents_link_fkey
    FOREIGN KEY (tenant_id, organization_id, link_id)
    REFERENCES public.cohort_section_link_versions (tenant_id, organization_id, id)
);

CREATE INDEX cohort_section_link_intents_link_idx
  ON public.cohort_section_link_intents (tenant_id, organization_id, link_id);

CREATE FUNCTION public.cohort_section_link_intent_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'enrolment.section_link_intent_immutable' USING ERRCODE = 'check_violation';
END;
$$;

CREATE TRIGGER cohort_section_link_intents_append_only
  BEFORE UPDATE OR DELETE ON public.cohort_section_link_intents
  FOR EACH ROW EXECUTE FUNCTION public.cohort_section_link_intent_guard();

ALTER TABLE public.cohort_section_link_intents ENABLE ROW LEVEL SECURITY;

CREATE POLICY cohort_section_link_intents_deny_direct
  ON public.cohort_section_link_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.cohort_section_link_intents
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.cohort_section_link_intents
  TO service_role;

COMMIT;
