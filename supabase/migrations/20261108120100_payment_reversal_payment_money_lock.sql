-- BP-PAYMENT-REVERSAL-001 (follow-up to 20261107120200 and 20261108120000): once
-- a payment has a live or applied reversal, its money columns are immutable,
-- for every database role including service_role.
--
-- Before this migration the only guard was application code
-- (assertNoLiveOrAppliedReversal). A direct service_role UPDATE could change
-- payments.amount after an applied reversal, leaving the allocation crediting
-- the original amount while the payment row showed another. The reversal
-- facts are already immutable in their own table; this closes the source.
--
-- The guard refuses a change to any money or binding column while a reversal
-- for the payment is 'requested' or 'applied'. 'requested' matches
-- assertNoLiveOrAppliedReversal, which blocks the same edits while a decision
-- is pending. Once a reversal is 'rejected', the payment is editable again.
--
-- Expand-only: one trigger function and one BEFORE UPDATE trigger; no table,
-- column or row changes.
BEGIN;

CREATE OR REPLACE FUNCTION public.bpa_payment_money_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF (NEW.tenant_id, NEW.organization_id, NEW.student_id, NEW.invoice_id,
      NEW.amount, NEW.payment_method, NEW.currency)
     IS DISTINCT FROM
     (OLD.tenant_id, OLD.organization_id, OLD.student_id, OLD.invoice_id,
      OLD.amount, OLD.payment_method, OLD.currency)
     AND EXISTS (
       SELECT 1 FROM public.payment_reversals r
       WHERE r.tenant_id = OLD.tenant_id AND r.payment_id = OLD.id
         AND r.status IN ('requested', 'applied')) THEN
    RAISE EXCEPTION 'a payment with a live or applied reversal has immutable money columns'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_payment_money_guard() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER payments_money_guard_for_reversals
BEFORE UPDATE ON public.payments
FOR EACH ROW EXECUTE FUNCTION public.bpa_payment_money_guard();

COMMIT;
