-- BP-PAYMENT-REVERSAL-001 (follow-up to 20261107120200): an applied reversal
-- must carry its effect in the database, not only in application code.
--
-- Before this migration a service_role write could set a reversal to 'applied'
-- with no allocation row and no invoice decrement, and the database accepted it.
-- The invariant is enforced here as a DEFERRABLE INITIALLY DEFERRED constraint
-- trigger, so the decision transaction (status update plus allocation insert)
-- can write its two rows in either order and is checked once, at COMMIT.
--
-- Expand-only: one trigger function and one constraint trigger. No table, column
-- or existing row is changed.
BEGIN;

CREATE OR REPLACE FUNCTION public.bpa_payment_reversal_applied_requires_allocation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  alloc_count integer;
  alloc_total numeric(15,2);
BEGIN
  SELECT count(*), coalesce(sum(a.amount), 0)
    INTO alloc_count, alloc_total
    FROM public.payment_reversal_allocations a
    WHERE a.tenant_id = NEW.tenant_id
      AND a.reversal_id = NEW.id;
  IF alloc_count <> 1 OR alloc_total <> NEW.amount THEN
    RAISE EXCEPTION 'an applied payment reversal must carry exactly one allocation equal to its amount'
      USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_payment_reversal_applied_requires_allocation() FROM PUBLIC, anon, authenticated;

CREATE CONSTRAINT TRIGGER payment_reversals_applied_requires_allocation
AFTER INSERT OR UPDATE ON public.payment_reversals
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
WHEN (NEW.status = 'applied')
EXECUTE FUNCTION public.bpa_payment_reversal_applied_requires_allocation();

COMMIT;
