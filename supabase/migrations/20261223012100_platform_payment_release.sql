-- INV-MONEY-271 and INV-TENANCY-030: an attempt that provably collected nothing
-- is released in the journal, and its reservation is retired in the same
-- transaction. The kind list is only extended; committed migrations are
-- unchanged.
-- Forward recovery: a wider check, one index, one function and one trigger, no row changes; released entries are history and stay, and a later migration replaces the guard.
BEGIN;
ALTER TABLE public.platform_payment_journal DROP CONSTRAINT platform_payment_journal_entry_check2;
ALTER TABLE public.platform_payment_journal ADD CONSTRAINT platform_payment_journal_entry_check2
  CHECK ((entry->>'kind' IN ('reserved','claimed','dispatched','bound','observed','contradicted','released')) IS TRUE);
ALTER TABLE public.platform_payment_journal ADD CONSTRAINT platform_payment_release_shape
  CHECK (entry->>'kind' <> 'released' OR (entry->>'actor' = 'server'
    AND entry->>'reason' IN ('not_sent','rejected','stale_quote','terminal_failure','operator_no_intent')) IS TRUE);
CREATE UNIQUE INDEX platform_payment_one_release ON public.platform_payment_journal(payment_id)
  WHERE entry->>'kind' = 'released';

CREATE FUNCTION public.platform_payment_release_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE kind text := NEW.entry->>'kind'; reason text := NEW.entry->>'reason';
  released boolean; claimed boolean; dispatched_at timestamptz; bound boolean; failed boolean; paid boolean;
BEGIN
  IF kind NOT IN ('dispatched','released') THEN RETURN NULL; END IF;
  SELECT COALESCE(bool_or(entry->>'kind' = 'released'), false),
      COALESCE(bool_or(entry->>'kind' = 'claimed'), false),
      min((entry->>'at')::timestamptz) FILTER (WHERE entry->>'kind' = 'dispatched'),
      COALESCE(bool_or(entry->>'kind' = 'bound'), false),
      COALESCE(bool_or(entry->'observation'->>'status' = 'failed'), false),
      COALESCE(bool_or(entry->'observation'->>'status' = 'paid'), false)
    INTO released, claimed, dispatched_at, bound, failed, paid
    FROM public.platform_payment_journal
    WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id;
  IF kind = 'dispatched' THEN
    IF released THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_ATTEMPT_RELEASED'; END IF;
    RETURN NULL;
  END IF;
  -- The finance writers' tenant lock, then the reservation row.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || NEW.tenant_id::text, 0));
  IF NOT claimed
    OR (reason IN ('not_sent','rejected') AND bound)
    OR (reason = 'stale_quote' AND (bound OR dispatched_at IS NOT NULL))
    OR (reason = 'terminal_failure' AND (NOT failed OR paid))
    OR (reason = 'operator_no_intent' AND (bound
      OR dispatched_at IS NULL
      OR (NEW.entry->>'at')::timestamptz - dispatched_at < interval '24 hours'
      OR COALESCE(NEW.entry->'operator'->>'actorId', '') = ''
      OR COALESCE(NEW.entry->'operator'->>'evidence', '') = ''))
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_RELEASE_REFUSED'; END IF;
  UPDATE public.subscription_payments SET status = 'failed', processed_at = now(), updated_at = now()
    WHERE tenant_id = NEW.tenant_id AND id = NEW.payment_id AND status = 'pending'
      AND (payment_reference ~ '^(stripe-|mpesa-)?reservation:'
        OR payment_reference = 'platform-dispatched:' || NEW.payment_id::text);
  IF NOT EXISTS (SELECT 1 FROM public.subscription_payments
    WHERE tenant_id = NEW.tenant_id AND id = NEW.payment_id AND status = 'failed')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_RELEASE_REFUSED'; END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER platform_payment_release_mark AFTER INSERT ON public.platform_payment_journal
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_release_guard();
REVOKE ALL ON FUNCTION public.platform_payment_release_guard() FROM PUBLIC, anon, authenticated;
COMMIT;
