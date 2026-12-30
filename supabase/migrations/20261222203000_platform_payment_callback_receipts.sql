-- INV-CONC-014/021, INV-SEC-036 and INV-TENANCY-030 practice candidate.
-- Scope classes (no tenant_id: an uncorrelated delivery names no school):
--   platform_payment_callback_unmatched  CONTROL_PLANE  owner: platform operations; append-only intake audit, no route serves a row
-- CONTROL_PLANE intake receipts: an uncorrelated delivery has no tenant scope.
-- Matched receipts keep tenant_id/school_id/payment_id NOT NULL, derived from
-- dispatch; unmatched receipts have no scope columns. Neither authorizes a money
-- effect or a tenant-facing global read.
-- Forward recovery: additive audit tables, a column and constraint, receipts are never dropped; stop callback intake and repair with a later migration.
BEGIN;
ALTER TABLE public.platform_payment_journal ADD COLUMN callback_digest text;
ALTER TABLE public.platform_payment_journal ADD CONSTRAINT platform_payment_callback_digest_shape
  CHECK (callback_digest IS NULL OR (kind = 'dispatched' AND callback_digest ~ '^[a-f0-9]{64}$'));
CREATE UNIQUE INDEX platform_payment_callback_correlation ON public.platform_payment_journal
  (provider,merchant,callback_digest)
  WHERE kind = 'dispatched' AND callback_digest IS NOT NULL;
CREATE TABLE public.platform_payment_callback_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  payment_id uuid NOT NULL,
  merchant text NOT NULL CHECK (length(merchant) BETWEEN 5 AND 10),
  correlation_digest text NOT NULL CHECK (correlation_digest ~ '^[a-f0-9]{64}$'),
  body_digest text NOT NULL CHECK (body_digest ~ '^[a-f0-9]{64}$'),
  disposition text NOT NULL CHECK (disposition IN
    ('received','malformed_reference','contradictory_reference','reference_unverified','accepted')),
  observed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (payment_id,tenant_id,school_id)
    REFERENCES public.platform_payment_quotes(payment_id,tenant_id,school_id) MATCH FULL ON DELETE RESTRICT
);
CREATE INDEX platform_payment_callback_receipt_scope ON public.platform_payment_callback_receipts
  (tenant_id,school_id,payment_id);
CREATE FUNCTION public.platform_payment_callback_receipt_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.platform_payment_journal
    WHERE tenant_id=NEW.tenant_id AND school_id=NEW.school_id AND payment_id=NEW.payment_id
      AND provider='mpesa' AND merchant=NEW.merchant AND kind='dispatched'
      AND callback_digest=NEW.correlation_digest
  ) THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_CALLBACK_UNCORRELATED'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_payment_callback_receipt_binding BEFORE INSERT ON public.platform_payment_callback_receipts
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_callback_receipt_guard();
CREATE TRIGGER platform_payment_callback_receipts_no_change BEFORE UPDATE OR DELETE ON public.platform_payment_callback_receipts
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_history_immutable();
CREATE TRIGGER platform_payment_callback_receipts_no_truncate BEFORE TRUNCATE ON public.platform_payment_callback_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_payment_history_immutable();
ALTER TABLE public.platform_payment_callback_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_payment_callback_receipts FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.platform_payment_callback_receipts TO service_role;
REVOKE ALL ON FUNCTION public.platform_payment_callback_receipt_guard() FROM PUBLIC,anon,authenticated;
COMMENT ON TABLE public.platform_payment_callback_receipts IS
  'TENANT transactional append-only M-Pesa intake audit of a correlated delivery; scope derives only from durable dispatch, not callback metadata';
CREATE TABLE public.platform_payment_callback_unmatched (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant text NOT NULL CHECK (length(merchant) BETWEEN 5 AND 10),
  correlation_digest text NOT NULL CHECK (correlation_digest ~ '^[a-f0-9]{64}$'),
  body_digest text NOT NULL CHECK (body_digest ~ '^[a-f0-9]{64}$'),
  disposition text NOT NULL CHECK (disposition IN ('received','uncorrelated')),
  observed_at timestamptz NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER platform_payment_callback_unmatched_no_change BEFORE UPDATE OR DELETE ON public.platform_payment_callback_unmatched
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_history_immutable();
CREATE TRIGGER platform_payment_callback_unmatched_no_truncate BEFORE TRUNCATE ON public.platform_payment_callback_unmatched
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_payment_history_immutable();
ALTER TABLE public.platform_payment_callback_unmatched ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_payment_callback_unmatched FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.platform_payment_callback_unmatched TO service_role;
COMMENT ON TABLE public.platform_payment_callback_unmatched IS
  'CONTROL_PLANE append-only M-Pesa intake audit of a delivery no dispatch names; independent application admission required';
COMMIT;
