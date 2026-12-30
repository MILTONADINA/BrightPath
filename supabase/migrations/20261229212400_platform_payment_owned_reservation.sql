-- INV-MONEY-271 and INV-TENANCY-030: the platform path collects only a
-- reservation it made itself, so it never posts over a school-finance request
-- that may be in flight. Additive; committed migrations are unchanged.
-- Forward recovery: one new function and two replaced trigger functions, no row changes; a later migration replaces them, and open platform reservations are reconciled with the provider first.
BEGIN;
CREATE FUNCTION public.platform_payment_reserve(p_tenant uuid, p_school uuid, p_invoice uuid)
RETURNS uuid LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE country text; invoice_total numeric; invoice_currency text; due numeric;
  pending_id uuid; pending_reference text; pending_amount numeric; new_id uuid := gen_random_uuid();
BEGIN
  -- The finance writers' tenant lock: at most one path reserves an invoice.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || p_tenant::text, 0));
  SELECT upper(s.country) INTO country FROM public.schools s WHERE s.id = p_school AND s.tenant_id = p_tenant;
  SELECT i.total_amount, i.currency INTO invoice_total, invoice_currency FROM public.subscription_invoices i
    WHERE i.id = p_invoice AND i.tenant_id = p_tenant AND i.status IN ('pending','partial','overdue') FOR UPDATE;
  IF country IS NULL OR invoice_total IS NULL THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_NOT_FOUND'; END IF;
  due := invoice_total - COALESCE((SELECT sum(c.amount) FROM public.subscription_payments c
    WHERE c.tenant_id = p_tenant AND c.invoice_id = p_invoice AND c.status = 'completed'), 0);
  IF due <= 0 OR invoice_currency IS DISTINCT FROM (CASE country WHEN 'KE' THEN 'KES' ELSE 'USD' END)
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_NOT_PAYABLE'; END IF;
  SELECT p.id, p.payment_reference, p.amount INTO pending_id, pending_reference, pending_amount
    FROM public.subscription_payments p
    WHERE p.tenant_id = p_tenant AND p.invoice_id = p_invoice AND p.status = 'pending' FOR UPDATE;
  IF pending_id IS NOT NULL THEN
    IF NOT COALESCE(pending_reference IN ('platform-reservation:' || pending_id::text,
        'platform-dispatched:' || pending_id::text), false)
      OR EXISTS (SELECT 1 FROM public.platform_payment_quotes q
        WHERE q.tenant_id = p_tenant AND q.payment_id = pending_id AND q.school_id <> p_school)
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_ALREADY_PROMPTED'; END IF;
    IF pending_amount = due OR EXISTS (SELECT 1 FROM public.platform_payment_journal j
      WHERE j.tenant_id = p_tenant AND j.school_id = p_school AND j.payment_id = pending_id
        AND j.entry->>'kind' = 'claimed')
    THEN RETURN pending_id; END IF;
    -- Never claimed, so nothing was sent: it gives way to the amount now due.
    UPDATE public.subscription_payments SET status = 'failed', processed_at = now(), updated_at = now()
      WHERE tenant_id = p_tenant AND id = pending_id AND status = 'pending';
  END IF;
  INSERT INTO public.subscription_payments
    (id, tenant_id, invoice_id, amount, currency, payment_method, payment_reference, status, created_at)
  VALUES (new_id, p_tenant, p_invoice, due, invoice_currency,
    CASE country WHEN 'KE' THEN 'mpesa' ELSE 'card' END,
    'platform-reservation:' || new_id::text, 'pending', now());
  RETURN new_id;
END $$;
REVOKE ALL ON FUNCTION public.platform_payment_reserve(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.platform_payment_reserve(uuid, uuid, uuid) TO service_role;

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
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.platform_payment_release_guard() RETURNS trigger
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
      AND payment_reference IN ('platform-reservation:' || NEW.payment_id::text,
        'platform-dispatched:' || NEW.payment_id::text);
  IF NOT EXISTS (SELECT 1 FROM public.subscription_payments
    WHERE tenant_id = NEW.tenant_id AND id = NEW.payment_id AND status = 'failed')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_RELEASE_REFUSED'; END IF;
  RETURN NULL;
END $$;
COMMIT;
