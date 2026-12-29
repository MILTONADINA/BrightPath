-- Feature 63 FR-020 (J117): the database keeps a definition reference inside its
-- school and keeps an approved definition as it was. Additive: one unique key,
-- one function and two triggers on participation_indicator_definitions, and one
-- foreign key on each definition table of 20261223224600. No row is rewritten.
-- Forward recovery: ship a later migration that removes, in this order, the
-- triggers participation_indicator_definitions_approved_immutable and
-- participation_indicator_definitions_no_truncate, the function
-- participation_indicator_definitions_guard(), the constraints
-- participation_definition_publications_definition_school and
-- participation_definition_drafts_base_school, then the constraint
-- participation_indicator_definitions_id_school_key. No rows are lost.
BEGIN;

ALTER TABLE public.participation_indicator_definitions
  ADD CONSTRAINT participation_indicator_definitions_id_school_key
  UNIQUE (id, tenant_id, organization_id);

ALTER TABLE public.participation_definition_drafts
  ADD CONSTRAINT participation_definition_drafts_base_school
  FOREIGN KEY (base_definition_id, tenant_id, organization_id)
  REFERENCES public.participation_indicator_definitions (id, tenant_id, organization_id);

ALTER TABLE public.participation_definition_publications
  ADD CONSTRAINT participation_definition_publications_definition_school
  FOREIGN KEY (id, tenant_id, organization_id)
  REFERENCES public.participation_indicator_definitions (id, tenant_id, organization_id);

CREATE FUNCTION public.participation_indicator_definitions_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id) THEN
      RETURN OLD;
    END IF;
  END IF;
  RAISE EXCEPTION 'INDICATOR.DEFINITION.HISTORY_IMMUTABLE' USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER participation_indicator_definitions_approved_immutable
  BEFORE UPDATE OR DELETE ON public.participation_indicator_definitions
  FOR EACH ROW WHEN (OLD.approved_by IS NOT NULL)
  EXECUTE FUNCTION public.participation_indicator_definitions_guard();

CREATE TRIGGER participation_indicator_definitions_no_truncate
  BEFORE TRUNCATE ON public.participation_indicator_definitions
  FOR EACH STATEMENT
  EXECUTE FUNCTION public.participation_indicator_definitions_guard();

REVOKE ALL ON FUNCTION public.participation_indicator_definitions_guard()
  FROM PUBLIC, anon, authenticated;

COMMIT;
