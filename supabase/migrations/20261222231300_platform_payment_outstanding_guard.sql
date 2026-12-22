-- INV-MONEY-271 and INV-TENANCY-030: the amount outstanding is checked in the
-- transaction that records the claim and the dispatch, under the finance
-- writers' tenant lock. Additive; committed migrations are unchanged.
-- Forward recovery: one function and one trigger, no schema or data rewrite; a wrong refusal sends nothing, and a later migration replaces the guard.
BEGIN;
CREATE FUNCTION public.platform_payment_outstanding_guard() RETURNS trigger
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
  ) THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_QUOTE_STALE'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_payment_outstanding_binding BEFORE INSERT ON public.platform_payment_journal
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_outstanding_guard();
REVOKE ALL ON FUNCTION public.platform_payment_outstanding_guard() FROM PUBLIC, anon, authenticated;
COMMIT;
