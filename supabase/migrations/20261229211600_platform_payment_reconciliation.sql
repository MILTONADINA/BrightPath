-- INV-MONEY-271, INV-SEC-036 and INV-CONC-014: review facts and callback-learned
-- references on the existing TENANT transactional append-only journal.
-- Forward recovery: a check constraint and a guard trigger, no row changes; a wrong refusal holds a payment, and a later migration replaces the guard.
BEGIN;
ALTER TABLE public.platform_payment_journal ADD CONSTRAINT platform_payment_mpesa_review_shape
CHECK (NOT (entry->'observation' ? 'mpesa') OR (
  provider='mpesa' AND entry->>'kind'='observed' AND entry->'observation'->>'status'='indeterminate'
  AND jsonb_typeof(entry->'observation'->'mpesa')='object'
  AND ((entry->'observation'->'mpesa') - ARRAY['reason','receipt','provenance'])='{}'::jsonb
  AND (NOT (entry->'observation'->'mpesa' ? 'reason') OR entry->'observation'->'mpesa'->>'reason' IN
    ('malformed_metadata','duplicate_metadata','unknown_callback_code','missing_callback_amount',
     'callback_amount_mismatch','callback_query_mismatch'))
  AND (NOT (entry->'observation'->'mpesa' ? 'receipt')
    OR (entry->'observation'->'mpesa'->>'receipt' ~ '^[A-Za-z0-9_-]{1,64}$'
      AND entry->'observation'->'mpesa'->>'provenance' = 'provider_reported_unverified'))
  AND (NOT (entry->'observation'->'mpesa' ? 'provenance') OR entry->'observation'->'mpesa' ? 'receipt')
) IS TRUE);
CREATE FUNCTION public.platform_payment_reconciliation_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  IF NEW.entry->'observation'->>'status' IS DISTINCT FROM 'paid' OR EXISTS (
    SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND entry->'observation'->>'status'='paid')
  THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND entry->'observation'->'mpesa' ? 'reason')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_RECONCILIATION_REQUIRED'; END IF;
  IF EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND entry->>'kind'='bound' AND entry->>'actor'='provider')
    AND NOT EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND entry->>'kind'='observed' AND entry->>'actor'='server'
      AND entry->'observation'->>'eventId' LIKE 'initiation:reference:%')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_REFERENCE_UNCONFIRMED'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_payment_reconciliation_binding BEFORE INSERT ON public.platform_payment_journal
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_reconciliation_guard();
REVOKE ALL ON FUNCTION public.platform_payment_reconciliation_guard() FROM PUBLIC,anon,authenticated;
COMMIT;
