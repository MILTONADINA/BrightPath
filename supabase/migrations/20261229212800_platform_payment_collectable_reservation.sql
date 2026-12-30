-- INV-MONEY-271 and INV-TENANCY-030: the platform reserves only an amount its
-- provider can take and only when what is due is known in the invoice's own
-- currency; a reservation never claimed can be cancelled by a recorded
-- decision. The reason list is only extended; committed migrations are
-- unchanged.
-- Forward recovery: a wider check and three replaced functions, no row changes; released entries are history and stay, and a later migration replaces the functions.
BEGIN;
ALTER TABLE public.platform_payment_journal DROP CONSTRAINT platform_payment_release_shape;
ALTER TABLE public.platform_payment_journal ADD CONSTRAINT platform_payment_release_shape
  CHECK (entry->>'kind' <> 'released' OR (entry->>'actor' = 'server'
    AND entry->>'reason' IN ('never_dispatched','not_sent','rejected','stale_quote','terminal_failure','operator_no_intent','cancelled')) IS TRUE);

CREATE OR REPLACE FUNCTION public.platform_payment_reserve(p_tenant uuid, p_school uuid, p_invoice uuid)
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
    -- Money completed in another currency leaves what is due unknown.
    OR EXISTS (SELECT 1 FROM public.subscription_payments c WHERE c.tenant_id = p_tenant
      AND c.invoice_id = p_invoice AND c.status = 'completed' AND c.currency IS DISTINCT FROM invoice_currency)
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
    IF EXISTS (SELECT 1 FROM public.platform_payment_journal j
      WHERE j.tenant_id = p_tenant AND j.school_id = p_school AND j.payment_id = pending_id
        AND j.entry->>'kind' = 'claimed')
    THEN RETURN pending_id; END IF;
  END IF;
  -- The providers' own limits: M-Pesa takes whole shillings up to
  -- 10,000,000 and a card at most 999,999.99. A reservation beyond them could
  -- never be collected and would block the school-finance path.
  IF (country = 'KE' AND (due <> trunc(due) OR due > 10000000))
    OR (country <> 'KE' AND due > 999999.99)
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_NOT_PAYABLE'; END IF;
  IF pending_id IS NOT NULL THEN
    IF pending_amount = due THEN RETURN pending_id; END IF;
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
CREATE OR REPLACE FUNCTION public.platform_payment_outstanding_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.entry->>'kind' NOT IN ('claimed','dispatched') THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || NEW.tenant_id::text, 0));
  IF NOT EXISTS (
    SELECT 1 FROM public.platform_payment_quotes q
    JOIN public.subscription_invoices i ON i.id = q.invoice_id AND i.tenant_id = q.tenant_id
    JOIN public.subscription_payments p ON p.id = q.payment_id AND p.tenant_id = q.tenant_id AND p.invoice_id = q.invoice_id
    WHERE q.tenant_id = NEW.tenant_id AND q.school_id = NEW.school_id AND q.payment_id = NEW.payment_id
      AND p.status = 'pending' AND i.status IN ('pending','partial','overdue')
      AND p.amount * 100 = q.amount_minor
      AND p.amount <= i.total_amount - COALESCE((SELECT sum(c.amount) FROM public.subscription_payments c
        WHERE c.tenant_id = q.tenant_id AND c.invoice_id = q.invoice_id AND c.status = 'completed'), 0)
      AND NOT EXISTS (SELECT 1 FROM public.subscription_payments c WHERE c.tenant_id = q.tenant_id
        AND c.invoice_id = q.invoice_id AND c.status = 'completed' AND c.currency IS DISTINCT FROM i.currency)
  ) THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_QUOTE_STALE'; END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.platform_payment_release_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE kind text := NEW.entry->>'kind'; reason text := NEW.entry->>'reason';
  released boolean; claimed boolean; dispatched_at timestamptz; bound boolean; observed boolean; failed boolean; paid boolean; money boolean;
BEGIN
  IF kind NOT IN ('dispatched','released') THEN RETURN NULL; END IF;
  SELECT COALESCE(bool_or(entry->>'kind' = 'released'), false),
      COALESCE(bool_or(entry->>'kind' = 'claimed'), false),
      min((entry->>'at')::timestamptz) FILTER (WHERE entry->>'kind' = 'dispatched'),
      COALESCE(bool_or(entry->>'kind' = 'bound'), false),
      COALESCE(bool_or(entry->>'kind' = 'observed'), false),
      COALESCE(bool_or(entry->'observation'->>'status' = 'failed'), false),
      COALESCE(bool_or(entry->'observation'->>'status' = 'paid'), false),
      -- Any sign of money: a success, a receipt, an amount that differs, a
      -- contradiction, or a review reason other than an unknown result code.
      COALESCE(bool_or(entry->>'kind' = 'contradicted'
        OR entry->'observation'->>'status' = 'paid'
        OR entry->'observation'->>'reportedStatus' = 'paid'
        OR entry->'observation' ? 'mismatch'
        OR entry->'observation'->'mpesa' ? 'receipt'
        OR entry->'observation'->'mpesa'->>'reason' <> 'unknown_callback_code'), false)
    INTO released, claimed, dispatched_at, bound, observed, failed, paid, money
    FROM public.platform_payment_journal
    WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id;
  IF kind = 'dispatched' THEN
    IF released THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_ATTEMPT_RELEASED'; END IF;
    RETURN NULL;
  END IF;
  -- The finance writers' tenant lock, then the reservation row.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || NEW.tenant_id::text, 0));
  -- A cancel is the one release of an attempt that was never claimed. The
  -- journal guard allows no dispatch or binding without a claim.
  IF (NOT claimed AND reason <> 'cancelled')
    OR (reason = 'cancelled' AND (claimed OR observed
      OR COALESCE(NEW.entry->'operator'->>'actorId', '') = ''
      OR COALESCE(NEW.entry->'operator'->>'evidence', '') = ''))
    OR (reason = 'never_dispatched' AND (dispatched_at IS NOT NULL OR bound OR observed))
    OR (reason IN ('not_sent','rejected') AND bound)
    OR (reason = 'stale_quote' AND (bound OR dispatched_at IS NOT NULL))
    OR (reason = 'terminal_failure' AND (NOT failed OR paid))
    -- A card intent stays payable, so a bound one is never retired.
    OR (reason = 'operator_no_intent' AND ((bound AND NEW.provider <> 'mpesa')
      OR money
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
