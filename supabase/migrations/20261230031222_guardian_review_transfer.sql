-- P3-34: organization_id on the case and its immutable history is the
-- originating school (composite FK). Record the actual deciding school too.
BEGIN;
ALTER TABLE public.guardian_link_case_events ADD COLUMN deciding_school_id uuid;

CREATE FUNCTION public.bp_guardian_case_transfer() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  -- The learner row is already locked by the transfer. Invalidate even a
  -- proposal-free screen, including on a round trip to the original school.
  UPDATE public.guardian_link_cases SET version=version+1, proposed_by=NULL,
    state=CASE WHEN state='proposed' THEN 'closed' ELSE state END
    WHERE tenant_id=NEW.tenant_id AND learner_id=NEW.id AND state IN ('held','proposed','ended');
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_guardian_case_transfer() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guardian_review_transfer AFTER UPDATE OF organization_id ON public.students
  FOR EACH ROW WHEN (OLD.organization_id IS DISTINCT FROM NEW.organization_id)
  EXECUTE FUNCTION public.bp_guardian_case_transfer();
COMMIT;
