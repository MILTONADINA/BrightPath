-- INV-MONEY-271 and INV-TENANCY-030: a provider reference that another
-- reservation row of the same invoice already holds is refused by its own code
-- and binds nothing. Additive; committed migrations are unchanged.
-- Forward recovery: replaces one trigger function, no row changes; a wrong refusal holds the payment, and a later migration replaces the guard.
BEGIN;
CREATE OR REPLACE FUNCTION public.platform_payment_reservation_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE kind text := NEW.entry->>'kind'; current_reference text;
  own text := 'platform-reservation:' || NEW.payment_id::text;
  marker text := 'platform-dispatched:' || NEW.payment_id::text;
BEGIN
  IF kind NOT IN ('claimed','dispatched','bound') THEN RETURN NULL; END IF;
  -- The finance writers' tenant lock, then the reservation row.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || NEW.tenant_id::text, 0));
  SELECT payment_reference INTO current_reference FROM public.subscription_payments
    WHERE tenant_id = NEW.tenant_id AND id = NEW.payment_id FOR UPDATE;
  IF current_reference IS DISTINCT FROM own
    AND (kind = 'claimed' OR current_reference IS DISTINCT FROM marker)
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_ALREADY_PROMPTED'; END IF;
  IF kind = 'dispatched' THEN
    UPDATE public.subscription_payments SET payment_reference = marker, updated_at = now()
      WHERE tenant_id = NEW.tenant_id AND id = NEW.payment_id AND status = 'pending';
  END IF;
  IF kind = 'bound' AND EXISTS (
    SELECT 1 FROM public.subscription_payments mine
    JOIN public.subscription_payments held ON held.tenant_id = mine.tenant_id
      AND held.invoice_id = mine.invoice_id AND held.id <> mine.id
    WHERE mine.tenant_id = NEW.tenant_id AND mine.id = NEW.payment_id
      AND held.payment_reference = NEW.entry->'binding'->>'providerRef')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_REFERENCE_HELD'; END IF;
  RETURN NULL;
END $$;
COMMIT;
