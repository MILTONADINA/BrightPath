-- INV-MONEY-271 and INV-TENANCY-030: an attempt that provably collected nothing
-- is released in the journal, and its reservation is retired in the same
-- transaction. The kind list is only extended; committed migrations are
-- unchanged.
-- Forward recovery: a wider check, one index, one function and one trigger, no row changes; released entries are history and stay, and a later migration replaces the guard.
BEGIN;
ALTER TABLE public.platform_payment_journal
  ADD COLUMN release_reason text, ADD COLUMN operator_actor_id text, ADD COLUMN operator_evidence text;
ALTER TABLE public.platform_payment_journal DROP CONSTRAINT platform_payment_journal_kind;
ALTER TABLE public.platform_payment_journal ADD CONSTRAINT platform_payment_journal_kind
  CHECK (kind IN ('reserved','claimed','dispatched','bound','observed','contradicted','released'));
ALTER TABLE public.platform_payment_journal ADD CONSTRAINT platform_payment_release_shape
  CHECK (CASE WHEN kind = 'released' THEN
    COALESCE(actor = 'server' AND release_reason IN ('not_sent','rejected','stale_quote','terminal_failure','operator_no_intent'), false)
    ELSE release_reason IS NULL AND operator_actor_id IS NULL AND operator_evidence IS NULL END);
CREATE UNIQUE INDEX platform_payment_one_release ON public.platform_payment_journal(payment_id)
  WHERE kind = 'released';

CREATE FUNCTION public.platform_payment_release_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE released boolean; claimed boolean; dispatched_at timestamptz; bound boolean; failed boolean; paid boolean;
BEGIN
  IF NEW.kind NOT IN ('dispatched','released') THEN RETURN NULL; END IF;
  SELECT COALESCE(bool_or(kind = 'released'), false),
      COALESCE(bool_or(kind = 'claimed'), false),
      min(occurred_at) FILTER (WHERE kind = 'dispatched'),
      COALESCE(bool_or(kind = 'bound'), false),
      COALESCE(bool_or(observation_status = 'failed'), false),
      COALESCE(bool_or(observation_status = 'paid'), false)
    INTO released, claimed, dispatched_at, bound, failed, paid
    FROM public.platform_payment_journal
    WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id;
  IF NEW.kind = 'dispatched' THEN
    IF released THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_ATTEMPT_RELEASED'; END IF;
    RETURN NULL;
  END IF;
  -- The finance writers' tenant lock, then the reservation row.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || NEW.tenant_id::text, 0));
  IF NOT claimed
    OR (NEW.release_reason IN ('not_sent','rejected') AND bound)
    OR (NEW.release_reason = 'stale_quote' AND (bound OR dispatched_at IS NOT NULL))
    OR (NEW.release_reason = 'terminal_failure' AND (NOT failed OR paid))
    OR (NEW.release_reason = 'operator_no_intent' AND (bound
      OR dispatched_at IS NULL
      OR NEW.occurred_at - dispatched_at < interval '24 hours'
      OR COALESCE(NEW.operator_actor_id, '') = ''
      OR COALESCE(NEW.operator_evidence, '') = ''))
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
