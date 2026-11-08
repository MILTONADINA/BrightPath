-- BP-PAYMENT-REVERSAL-001 (PR #436 gate round 3, RACE-1 and the authenticated
-- role leak): the reversal source binding (20261108150000) and the payment
-- money guard (20261108150100) must serialise on the payment row.
--
-- Race: both triggers read payments without a row lock. Under READ COMMITTED,
-- a money UPDATE left open while a reversal insert reads the payment (or the
-- reverse) lets both commit: payments.amount 999.00 beside a reversal of
-- 1234.56. The money guard also checked for a reversal before any lock was
-- held, and a BEFORE UPDATE row lock does not re-run the trigger after a wait.
--
-- Lock mode: FOR NO KEY UPDATE, on the payment row, taken by both writers
-- before they read the reversal facts or the payment amount.
--   * It is the mode an UPDATE that leaves key columns alone takes anyway, so a
--     money update and a binding insert contend on exactly one lock.
--   * It conflicts with itself, so two reversal inserts for one payment and a
--     money update serialise, and each path takes only this one payment lock.
--   * It does not conflict with FOR KEY SHARE, the lock foreign-key checks take
--     on payments, so a reversal insert cannot deadlock against its own FK
--     check. FOR UPDATE would block those checks needlessly.
--   * FOR SHARE is refused: two reversal inserts could each hold it and then
--     both wait to upgrade for a money change, which is a deadlock.
--   * The lock order is payment row first, then the reversal row. Neither path
--     locks a reversal row first, so there is no cycle.
--
-- Privilege: FOR NO KEY UPDATE requires UPDATE on payments, so the binding stays
-- SECURITY INVOKER. A caller without UPDATE on payments gets PostgreSQL's normal
-- permission error on payments itself.
--
-- The money guard becomes SECURITY DEFINER with a fixed search_path. Its
-- existence check on payment_reversals then runs with the owner's privilege. A
-- caller who may update payments (authenticated, under RLS) gets the guard's own
-- error, not a permission error naming payment_reversals, and learns nothing
-- about that table. The guard takes the payment row lock only when a money
-- column changes, before the reversal check.
--
-- Expand-only: two trigger function bodies replaced; no table, column, row,
-- trigger or grant changes. The triggers keep their names and bindings.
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
  -- Serialise with money updates on this payment (see header). The row is
  -- re-read under the lock, so a money update that committed while this
  -- insert waited is seen here and refused.
  SELECT p.student_id, p.amount, lower(btrim(p.payment_method)),
         upper(btrim(coalesce(p.currency, 'KES'))), p.organization_id,
         p.status, p.deleted_at
    INTO source_student, source_amount, source_method,
         source_currency, source_org, source_status, source_deleted
    FROM public.payments p
    WHERE p.tenant_id = NEW.tenant_id AND p.id = NEW.payment_id
    FOR NO KEY UPDATE;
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

CREATE OR REPLACE FUNCTION public.bpa_payment_money_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (NEW.tenant_id, NEW.organization_id, NEW.student_id, NEW.invoice_id,
      NEW.amount, NEW.payment_method, NEW.currency)
     IS DISTINCT FROM
     (OLD.tenant_id, OLD.organization_id, OLD.student_id, OLD.invoice_id,
      OLD.amount, OLD.payment_method, OLD.currency) THEN
    -- Take the payment row lock BEFORE checking for reversals. A BEFORE trigger
    -- does not re-run after the UPDATE waits on a row lock, so the check must
    -- happen after this lock is held. Its snapshot then sees any reversal that
    -- committed while this statement waited.
    PERFORM 1 FROM public.payments p
      WHERE p.tenant_id = OLD.tenant_id AND p.id = OLD.id
      FOR NO KEY UPDATE;
    IF EXISTS (
       SELECT 1 FROM public.payment_reversals r
       WHERE r.tenant_id = OLD.tenant_id AND r.payment_id = OLD.id
         AND r.status IN ('requested', 'applied')) THEN
      RAISE EXCEPTION 'a payment with a live or applied reversal has immutable money columns'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_payment_money_guard() FROM PUBLIC, anon, authenticated;

COMMIT;
