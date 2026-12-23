-- INV-MONEY-271 and INV-TENANCY-030: a success for more than is still due is
-- never journalled as plain paid. One function says whether a platform payment
-- is still covered by what its invoice is owed; the journal refuses a first
-- paid observation that is not, and the platform records it as held. The
-- mismatch list is only extended; committed migrations are unchanged.
-- Forward recovery: a wider check, one function, one trigger function and trigger, no row changes; a held payment stays held, and a later migration replaces the guard.
BEGIN;
ALTER TABLE public.platform_payment_journal DROP CONSTRAINT platform_payment_mismatch_shape;
ALTER TABLE public.platform_payment_journal ADD CONSTRAINT platform_payment_mismatch_shape
CHECK (NOT (entry->'observation' ? 'mismatch') OR (
  entry->>'kind'='observed' AND entry->'observation'->>'status'='indeterminate'
  AND entry->'observation'->>'mismatch' IN ('amount_mismatch','currency_mismatch','over_outstanding')
) IS TRUE);

CREATE FUNCTION public.platform_payment_covered(p_tenant uuid, p_school uuid, p_payment uuid)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_payment_quotes q
    JOIN public.subscription_invoices i ON i.id = q.invoice_id AND i.tenant_id = q.tenant_id
    JOIN public.subscription_payments p ON p.id = q.payment_id AND p.tenant_id = q.tenant_id AND p.invoice_id = q.invoice_id
    WHERE q.tenant_id = p_tenant AND q.school_id = p_school AND q.payment_id = p_payment
      AND i.status IN ('pending','partial','overdue') AND p.amount * 100 = q.amount_minor
      -- Every completed payment counts, this one too: a success on a row that
      -- another path already completed is held, not read as fresh money.
      AND p.amount <= i.total_amount - COALESCE((SELECT sum(c.amount) FROM public.subscription_payments c
        WHERE c.tenant_id = q.tenant_id AND c.invoice_id = q.invoice_id AND c.status = 'completed'), 0)
      AND NOT EXISTS (SELECT 1 FROM public.subscription_payments c WHERE c.tenant_id = q.tenant_id
        AND c.invoice_id = q.invoice_id AND c.status = 'completed'
        AND c.currency IS DISTINCT FROM i.currency)
  )
$$;
REVOKE ALL ON FUNCTION public.platform_payment_covered(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.platform_payment_covered(uuid, uuid, uuid) TO service_role;

CREATE FUNCTION public.platform_payment_covered_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW.entry->'observation'->>'status' IS DISTINCT FROM 'paid' THEN RETURN NEW; END IF;
  -- The finance writers' tenant lock, so what is due cannot move under the check.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:finance:' || NEW.tenant_id::text, 0));
  IF NOT EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id
      AND entry->'observation'->>'status' = 'paid')
    AND NOT public.platform_payment_covered(NEW.tenant_id, NEW.school_id, NEW.payment_id)
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_OVER_OUTSTANDING'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_payment_covered_binding BEFORE INSERT ON public.platform_payment_journal
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_covered_guard();
REVOKE ALL ON FUNCTION public.platform_payment_covered_guard() FROM PUBLIC, anon, authenticated;
COMMIT;
