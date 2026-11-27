-- BP-PAYMENT-REVERSAL-001 (follow-up to 20261107120200 and 20261107130000): the
-- retained ledger must refuse the writes its own invariants name, not only the
-- updates and deletes it already traps.
--
--   1. An allocation row can be inserted only for an applied reversal, and an
--      applied reversal takes exactly one. Before this migration a service_role
--      write could attach an allocation to a requested or rejected reversal, or
--      a second allocation to an applied one, and the database accepted it.
--   2. A requested reversal's decision_note is fixed until the requested ->
--      applied/rejected decision. Before this migration it could be rewritten
--      while the status stayed requested, against the stated "only the decision
--      may change" invariant.
--
-- The decision transaction claims the row to 'applied' before it inserts the
-- allocation, so the allocation insert sees its own applied parent. Expand-only:
-- two trigger functions and three triggers; no table, column or row changes.
BEGIN;

CREATE OR REPLACE FUNCTION public.bpa_payment_reversal_allocation_insert_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  parent_status text;
  existing_count integer;
BEGIN
  SELECT r.status INTO parent_status
    FROM public.payment_reversals r
    WHERE r.tenant_id = NEW.tenant_id AND r.id = NEW.reversal_id;
  IF parent_status IS DISTINCT FROM 'applied' THEN
    RAISE EXCEPTION 'a payment reversal allocation requires an applied reversal'
      USING ERRCODE = '23514';
  END IF;
  SELECT count(*) INTO existing_count
    FROM public.payment_reversal_allocations a
    WHERE a.tenant_id = NEW.tenant_id AND a.reversal_id = NEW.reversal_id;
  IF existing_count > 0 THEN
    RAISE EXCEPTION 'an applied payment reversal carries exactly one allocation'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_payment_reversal_allocation_insert_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER payment_reversal_allocations_insert_guard
BEFORE INSERT ON public.payment_reversal_allocations
FOR EACH ROW EXECUTE FUNCTION public.bpa_payment_reversal_allocation_insert_guard();

CREATE OR REPLACE FUNCTION public.bpa_payment_reversal_requested_note_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.status = 'requested'
     AND NEW.decision_note IS DISTINCT FROM OLD.decision_note THEN
    RAISE EXCEPTION 'only a requested -> applied/rejected decision may change a payment reversal'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_payment_reversal_requested_note_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER payment_reversals_requested_note_guard
BEFORE UPDATE ON public.payment_reversals
FOR EACH ROW EXECUTE FUNCTION public.bpa_payment_reversal_requested_note_guard();

COMMIT;
