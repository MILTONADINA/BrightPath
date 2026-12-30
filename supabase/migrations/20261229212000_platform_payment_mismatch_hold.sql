-- INV-MONEY-271: a provider amount or currency that differs from the quote is
-- journalled as an unclear reconciliation record, and no later row reads paid
-- over it. Additive; committed migrations are unchanged.
-- Forward recovery: a check constraint and a guard trigger, no row changes; a held payment stays held, and a later migration replaces the guard.
BEGIN;
ALTER TABLE public.platform_payment_journal ADD CONSTRAINT platform_payment_mismatch_shape
CHECK (NOT (entry->'observation' ? 'mismatch') OR (
  entry->>'kind'='observed' AND entry->'observation'->>'status'='indeterminate'
  AND entry->'observation'->>'mismatch' IN ('amount_mismatch','currency_mismatch')
) IS TRUE);
CREATE FUNCTION public.platform_payment_mismatch_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  IF NEW.entry->'observation'->>'status' = 'paid'
    AND EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND entry->'observation' ? 'mismatch')
    AND NOT EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND entry->'observation'->>'status'='paid')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_RECONCILIATION_REQUIRED'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_payment_mismatch_binding BEFORE INSERT ON public.platform_payment_journal
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_mismatch_guard();
REVOKE ALL ON FUNCTION public.platform_payment_mismatch_guard() FROM PUBLIC,anon,authenticated;
COMMIT;
