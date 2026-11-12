-- BP-LIBRARY-CUSTODY-001 (FR-008, US-23.5). Custody history is append-only in
-- the database, not only by convention in the service layer: a custody
-- transition, a return fact and a stored conflict are facts that are never
-- rewritten or removed, so concurrent claims reconcile to one custody state with
-- the history preserved. Nothing in the backend updates or deletes these rows.
--
-- A row may still disappear with its parent (tenant or copy ON DELETE CASCADE):
-- that delete arrives from inside the foreign-key trigger (trigger depth > 1).
-- Any direct UPDATE or DELETE is refused.
--
-- Expand-only: one function and three triggers; no column or row changes.
BEGIN;

CREATE OR REPLACE FUNCTION public.library_custody_facts_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND pg_trigger_depth() > 1 THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$;

DROP TRIGGER IF EXISTS library_copy_custody_no_update_delete ON public.library_copy_custody;
CREATE TRIGGER library_copy_custody_no_update_delete
  BEFORE UPDATE OR DELETE ON public.library_copy_custody
  FOR EACH ROW EXECUTE FUNCTION public.library_custody_facts_append_only();

DROP TRIGGER IF EXISTS library_return_facts_no_update_delete ON public.library_return_facts;
CREATE TRIGGER library_return_facts_no_update_delete
  BEFORE UPDATE OR DELETE ON public.library_return_facts
  FOR EACH ROW EXECUTE FUNCTION public.library_custody_facts_append_only();

DROP TRIGGER IF EXISTS library_intent_conflicts_no_update_delete ON public.library_intent_conflicts;
CREATE TRIGGER library_intent_conflicts_no_update_delete
  BEFORE UPDATE OR DELETE ON public.library_intent_conflicts
  FOR EACH ROW EXECUTE FUNCTION public.library_custody_facts_append_only();

COMMIT;
