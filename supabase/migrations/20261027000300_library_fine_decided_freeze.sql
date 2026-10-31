-- BPA-LIBRARY (feature 23): freeze decided appeals and the financial identity of a fine.
--
-- library_fine_appeals_decided_shape_check (20261027000100_bpa_library.sql)
-- accepts DECIDED -> DECIDED with a different decision, so only the backend
-- `WHERE state = 'OPEN'` kept a decided appeal from being flipped. A decided
-- appeal is now immutable below the application.
--
-- library_fine_obligations.amount_minor / currency / policy_version /
-- ledger_ref are the financial facts a fine was assessed with. Only state and
-- version move afterwards (dispute, reversal); the four facts never change.
--
-- Additive and re-runnable. Existing rows are not rewritten, so nothing here
-- can fail on data already stored.
--
-- Rollback: DROP TRIGGER IF EXISTS library_fine_appeals_decided_frozen ON public.library_fine_appeals;
--           DROP TRIGGER IF EXISTS library_fine_obligations_facts_frozen ON public.library_fine_obligations;
--           DROP FUNCTION IF EXISTS public.reject_library_decided_appeal_update();
--           DROP FUNCTION IF EXISTS public.reject_library_fine_fact_update();

BEGIN;

CREATE OR REPLACE FUNCTION public.reject_library_decided_appeal_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.state = 'DECIDED' THEN
    RAISE EXCEPTION 'a decided library fine appeal is immutable'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS library_fine_appeals_decided_frozen
  ON public.library_fine_appeals;
CREATE TRIGGER library_fine_appeals_decided_frozen
BEFORE UPDATE ON public.library_fine_appeals
FOR EACH ROW EXECUTE FUNCTION public.reject_library_decided_appeal_update();

CREATE OR REPLACE FUNCTION public.reject_library_fine_fact_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.amount_minor IS DISTINCT FROM OLD.amount_minor
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.policy_version IS DISTINCT FROM OLD.policy_version
     OR NEW.ledger_ref IS DISTINCT FROM OLD.ledger_ref THEN
    RAISE EXCEPTION 'library fine amount, currency, policy version and ledger reference are immutable'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS library_fine_obligations_facts_frozen
  ON public.library_fine_obligations;
CREATE TRIGGER library_fine_obligations_facts_frozen
BEFORE UPDATE ON public.library_fine_obligations
FOR EACH ROW EXECUTE FUNCTION public.reject_library_fine_fact_update();

COMMIT;
