-- BP-PAYMENT-REVERSAL-001 (follow-up to 20261107120200 and 20261108090000): a
-- reversal must be bound to the payment it reverses, in the database.
--
-- Before this migration a service_role write could create a payment_reversals
-- row whose amount, payment method or student differed from the referenced
-- payment, and an allocation could credit an invoice other than the payment's
-- invoice. The application always derives these from the payment, but the
-- migration's threat model is direct service_role writes, so the binding is
-- enforced here:
--
--   1. A reversal row is accepted only when its tenant's payment has the same
--      amount, student and payment method (compared as the application does:
--      trimmed and lower-cased).
--   2. An allocation row is accepted only when it credits the invoice that its
--      reversal's payment was credited to.
--
-- Both are BEFORE INSERT row triggers. The application writes these facts once
-- and they are immutable afterwards (20261107120200), so checking at insert is
-- sufficient. Expand-only: two trigger functions and two triggers; no table,
-- column or row changes.
BEGIN;

CREATE OR REPLACE FUNCTION public.bpa_payment_reversal_source_binding()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  source_student uuid;
  source_amount numeric(15,2);
  source_method text;
BEGIN
  SELECT p.student_id, p.amount, lower(btrim(p.payment_method))
    INTO source_student, source_amount, source_method
    FROM public.payments p
    WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.payment_id;
  IF source_student IS DISTINCT FROM NEW.student_id
     OR source_amount IS DISTINCT FROM NEW.amount
     OR source_method IS DISTINCT FROM NEW.payment_method THEN
    RAISE EXCEPTION 'a payment reversal must match the amount, method and student of its payment'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_payment_reversal_source_binding() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER payment_reversals_source_binding
BEFORE INSERT ON public.payment_reversals
FOR EACH ROW EXECUTE FUNCTION public.bpa_payment_reversal_source_binding();

CREATE OR REPLACE FUNCTION public.bpa_payment_reversal_allocation_source_binding()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  source_invoice uuid;
BEGIN
  SELECT p.invoice_id INTO source_invoice
    FROM public.payment_reversals r
    JOIN public.payments p ON p.tenant_id = r.tenant_id AND p.id = r.payment_id
    WHERE r.tenant_id = NEW.tenant_id AND r.id = NEW.reversal_id;
  IF source_invoice IS DISTINCT FROM NEW.invoice_id THEN
    RAISE EXCEPTION 'a payment reversal allocation must credit the invoice of its payment'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_payment_reversal_allocation_source_binding() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER payment_reversal_allocations_source_binding
BEFORE INSERT ON public.payment_reversal_allocations
FOR EACH ROW EXECUTE FUNCTION public.bpa_payment_reversal_allocation_source_binding();

COMMIT;
