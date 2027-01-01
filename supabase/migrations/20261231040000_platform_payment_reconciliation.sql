-- INV-MONEY-271, INV-SEC-036 and INV-CONC-014: review facts and callback-learned
-- references on the existing TENANT transactional append-only journal.
-- Forward recovery: a check constraint and a guard trigger, no row changes; a wrong refusal holds a payment, and a later migration replaces the guard.
BEGIN;
ALTER TABLE public.platform_payment_journal
  ADD COLUMN mpesa_reason text, ADD COLUMN mpesa_receipt text, ADD COLUMN mpesa_provenance text;
ALTER TABLE public.platform_payment_journal ADD CONSTRAINT platform_payment_mpesa_review_shape
CHECK ((mpesa_reason IS NULL AND mpesa_receipt IS NULL AND mpesa_provenance IS NULL) OR (
  provider='mpesa' AND kind='observed' AND observation_status='indeterminate'
  AND (mpesa_reason IS NULL OR mpesa_reason IN
    ('malformed_metadata','duplicate_metadata','unknown_callback_code','missing_callback_amount',
     'callback_amount_mismatch','callback_query_mismatch'))
  AND (mpesa_receipt IS NULL
    OR (mpesa_receipt ~ '^[A-Za-z0-9_-]{1,64}$'
      AND mpesa_provenance = 'provider_reported_unverified'))
  AND (mpesa_provenance IS NULL OR mpesa_receipt IS NOT NULL)
) IS TRUE);
CREATE FUNCTION public.platform_payment_reconciliation_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$
BEGIN
  IF NEW.observation_status IS DISTINCT FROM 'paid' OR EXISTS (
    SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND observation_status='paid')
  THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND mpesa_reason IS NOT NULL)
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_RECONCILIATION_REQUIRED'; END IF;
  IF EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND kind='bound' AND actor='provider')
    AND NOT EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE
      tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND kind='observed' AND actor='server'
      AND event_id LIKE 'initiation:reference:%')
  THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_REFERENCE_UNCONFIRMED'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_payment_reconciliation_binding BEFORE INSERT ON public.platform_payment_journal
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_reconciliation_guard();
REVOKE ALL ON FUNCTION public.platform_payment_reconciliation_guard() FROM PUBLIC,anon,authenticated;
COMMIT;
