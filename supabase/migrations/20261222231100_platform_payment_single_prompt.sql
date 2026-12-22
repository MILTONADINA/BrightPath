-- INV-MONEY-271 and INV-TENANCY-030: one reservation is prompted once. The
-- platform journal's claim, dispatch and binding act on the existing SaaS
-- reservation row in the same transaction, so the school finance path sees it as
-- already prompted. Additive; committed migrations are unchanged.
-- Forward recovery: one function and one trigger, no schema or data rewrite; a later migration replaces them, and a marked reservation is reconciled with the provider before its reference is changed.
BEGIN;
CREATE FUNCTION public.platform_payment_reservation_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE kind text := NEW.entry->>'kind'; current_reference text; next_reference text;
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
  next_reference := CASE kind
    WHEN 'dispatched' THEN 'platform-dispatched:' || NEW.payment_id::text
    ELSE NEW.entry->'binding'->>'providerRef' END;
  IF COALESCE(current_reference !~ '^(stripe-|mpesa-)?reservation:', false)
    AND current_reference <> 'platform-dispatched:' || NEW.payment_id::text
    AND current_reference <> next_reference
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_ALREADY_PROMPTED'; END IF;
  UPDATE public.subscription_payments SET payment_reference = next_reference, updated_at = now()
    WHERE tenant_id = NEW.tenant_id AND id = NEW.payment_id AND status = 'pending';
  RETURN NULL;
END $$;
CREATE TRIGGER platform_payment_reservation_mark AFTER INSERT ON public.platform_payment_journal
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_reservation_guard();
REVOKE ALL ON FUNCTION public.platform_payment_reservation_guard() FROM PUBLIC, anon, authenticated;
COMMIT;
