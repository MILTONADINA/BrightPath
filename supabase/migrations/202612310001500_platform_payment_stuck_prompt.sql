-- INV-MONEY-271 and INV-TENANCY-030: an M-Pesa prompt is used once, so one that
-- was accepted and never confirmed paid or cancelled may be retired by a
-- recorded operator decision after a day, never once any money was reported.
-- Replaces one trigger function; committed migrations are unchanged.
-- Forward recovery: a replaced trigger function, no row changes; a retirement is history and a late success is quarantined, and a later migration replaces the guard.
BEGIN;
CREATE OR REPLACE FUNCTION public.platform_payment_release_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE released boolean; claimed boolean; dispatched_at timestamptz; bound boolean; observed boolean; failed boolean; paid boolean; money boolean;
BEGIN
  IF NEW.kind NOT IN ('dispatched','released') THEN RETURN NULL; END IF;
  SELECT COALESCE(bool_or(kind = 'released'), false),
      COALESCE(bool_or(kind = 'claimed'), false),
      min(occurred_at) FILTER (WHERE kind = 'dispatched'),
      COALESCE(bool_or(kind = 'bound'), false),
      COALESCE(bool_or(kind = 'observed'), false),
      COALESCE(bool_or(observation_status = 'failed'), false),
      COALESCE(bool_or(observation_status = 'paid'), false),
      -- Any sign of money: a success, a receipt, an amount that differs, a
      -- contradiction, or a review reason other than an unknown result code.
      COALESCE(bool_or(kind = 'contradicted'
        OR observation_status = 'paid'
        OR reported_status = 'paid'
        OR mismatch IS NOT NULL
        OR mpesa_receipt IS NOT NULL
        OR mpesa_reason <> 'unknown_callback_code'), false)
    INTO released, claimed, dispatched_at, bound, observed, failed, paid, money
    FROM public.platform_payment_journal
    WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id;
  IF NEW.kind = 'dispatched' THEN
    IF released THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_ATTEMPT_RELEASED'; END IF;
    RETURN NULL;
  END IF;
  -- The finance writers' tenant lock, then the reservation row.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || NEW.tenant_id::text, 0));
  IF NOT claimed
    OR (NEW.release_reason = 'never_dispatched' AND (dispatched_at IS NOT NULL OR bound OR observed))
    OR (NEW.release_reason IN ('not_sent','rejected') AND bound)
    OR (NEW.release_reason = 'stale_quote' AND (bound OR dispatched_at IS NOT NULL))
    OR (NEW.release_reason = 'terminal_failure' AND (NOT failed OR paid))
    -- A card intent stays payable, so a bound one is never retired.
    OR (NEW.release_reason = 'operator_no_intent' AND ((bound AND NEW.provider <> 'mpesa')
      OR money
      OR dispatched_at IS NULL
      OR NEW.occurred_at - dispatched_at < interval '24 hours'
      OR COALESCE(NEW.operator_actor_id, '') = ''
      OR COALESCE(NEW.operator_evidence, '') = ''))
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_RELEASE_REFUSED'; END IF;
  UPDATE public.subscription_payments SET status = 'failed', processed_at = now(), updated_at = now()
    WHERE tenant_id = NEW.tenant_id AND id = NEW.payment_id AND status = 'pending'
      AND payment_reference IN ('platform-reservation:' || NEW.payment_id::text,
        'platform-dispatched:' || NEW.payment_id::text);
  IF NOT EXISTS (SELECT 1 FROM public.subscription_payments
    WHERE tenant_id = NEW.tenant_id AND id = NEW.payment_id AND status = 'failed')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_RELEASE_REFUSED'; END IF;
  RETURN NULL;
END $$;
COMMIT;
