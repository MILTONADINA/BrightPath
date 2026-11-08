-- BP-PAYMENT-REVERSAL-001 (follow-up to 20261108100000): the reversal source
-- binding must also bind the currency, organization and live completed status
-- of the payment it reverses.
--
-- 20261108100000 bound only student, amount and payment method. A direct
-- service_role insert could still create a reversal in a different currency
-- or organization from its payment, or against a payment that is voided or
-- soft-deleted. The application refuses all four (payment-reversal-core.helper.ts
-- planManualReversal: status must be 'completed'; currency derives from the
-- payment), but the ledger's threat model is direct service_role writes.
--
-- This replaces the body of the existing BEFORE INSERT trigger function. The
-- trigger itself is unchanged. Expand-only: no table, column or row changes.
-- Currency compares as planManualReversal derives it: NULL payment currency
-- means KES, and both sides are upper-cased and trimmed.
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
  source_currency text;
  source_org uuid;
  source_status text;
  source_deleted timestamptz;
BEGIN
  SELECT p.student_id, p.amount, lower(btrim(p.payment_method)),
         upper(btrim(coalesce(p.currency, 'KES'))), p.organization_id,
         p.status, p.deleted_at
    INTO source_student, source_amount, source_method,
         source_currency, source_org, source_status, source_deleted
    FROM public.payments p
    WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.payment_id;
  IF NOT FOUND
     OR source_student IS DISTINCT FROM NEW.student_id
     OR source_amount IS DISTINCT FROM NEW.amount
     OR source_method IS DISTINCT FROM NEW.payment_method
     OR source_currency IS DISTINCT FROM upper(btrim(NEW.currency))
     OR source_org IS DISTINCT FROM NEW.organization_id
     OR source_status IS DISTINCT FROM 'completed'
     OR source_deleted IS NOT NULL THEN
    RAISE EXCEPTION 'a payment reversal must match the amount, method, student, currency and organization of its payment, and its payment must be completed and live'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;
