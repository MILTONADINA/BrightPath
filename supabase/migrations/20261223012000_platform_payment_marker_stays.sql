-- INV-MONEY-271: a binding leaves the platform's marker on the reservation row,
-- so the school-finance cleanup and readers never treat a platform intent as
-- their own. Additive; committed migrations are unchanged.
-- Forward recovery: replaces one trigger function, no row changes; a later migration replaces it, and a marked reservation is reconciled with the provider before its reference is changed.
BEGIN;
CREATE OR REPLACE FUNCTION public.platform_payment_reservation_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE kind text := NEW.entry->>'kind'; current_reference text;
  marker text := 'platform-dispatched:' || NEW.payment_id::text;
BEGIN
  IF kind NOT IN ('claimed','dispatched','bound') THEN RETURN NULL; END IF;
  -- The finance writers' tenant lock, then the reservation row.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || NEW.tenant_id::text, 0));
  SELECT payment_reference INTO current_reference FROM public.subscription_payments
    WHERE tenant_id = NEW.tenant_id AND id = NEW.payment_id FOR UPDATE;
  IF kind = 'claimed' THEN
    IF COALESCE(current_reference !~ '^(stripe-|mpesa-)?reservation:', false)
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_ALREADY_PROMPTED'; END IF;
    RETURN NULL;
  END IF;
  IF COALESCE(current_reference !~ '^(stripe-|mpesa-)?reservation:', false)
    AND current_reference <> marker
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_ALREADY_PROMPTED'; END IF;
  IF kind = 'dispatched' THEN
    UPDATE public.subscription_payments SET payment_reference = marker, updated_at = now()
      WHERE tenant_id = NEW.tenant_id AND id = NEW.payment_id AND status = 'pending';
  END IF;
  RETURN NULL;
END $$;
COMMIT;
