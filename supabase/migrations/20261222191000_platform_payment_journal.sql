-- Practice candidate for INV-MONEY-002/027, INV-CONC-014/021 and INV-TENANCY-030.
-- Tenant transactional data, NOT a school-fee ledger or shared webhook store.
-- Provider callbacks are CONTROL_PLANE application reads with server-derived
-- scope; independent route/capability admission belongs to the integration owner.
-- Forward recovery: additive tables, never dropped once money is journalled; keep the history, stop the platform writers and repair with a later migration.
BEGIN;
CREATE TABLE public.platform_payment_quotes (
  payment_id uuid PRIMARY KEY REFERENCES public.subscription_payments(id) ON DELETE RESTRICT,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES public.subscription_invoices(id) ON DELETE RESTRICT,
  quote_id text NOT NULL CHECK (length(quote_id) BETWEEN 1 AND 128),
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  currency text NOT NULL CHECK (currency IN ('USD','KES')),
  amount_minor numeric(64,0) NOT NULL CHECK (amount_minor > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (payment_id, tenant_id, school_id)
);
CREATE TABLE public.platform_payment_journal (
  payment_id uuid NOT NULL,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  sequence integer NOT NULL CHECK (sequence > 0),
  provider text NOT NULL CHECK (length(provider) BETWEEN 1 AND 64),
  merchant text NOT NULL CHECK (length(merchant) BETWEEN 1 AND 256),
  kind text NOT NULL CONSTRAINT platform_payment_journal_kind
    CHECK (kind IN ('reserved','claimed','dispatched','bound','observed','contradicted')),
  actor text NOT NULL CONSTRAINT platform_payment_journal_actor CHECK (actor IN ('server','provider')),
  occurred_at timestamptz NOT NULL,
  provider_ref text,
  merchant_request_id text,
  observation_status text,
  event_id text,
  fingerprint text,
  reported_status text CONSTRAINT platform_payment_reported_status CHECK (reported_status IN ('paid','failed')),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (payment_id, sequence),
  FOREIGN KEY (payment_id, tenant_id, school_id)
    REFERENCES public.platform_payment_quotes(payment_id, tenant_id, school_id) ON DELETE RESTRICT,
  CONSTRAINT platform_payment_binding_shape CHECK (
    CASE WHEN kind = 'bound' THEN COALESCE(provider_ref, '') <> '' AND merchant_request_id IS NOT NULL
    ELSE provider_ref IS NULL AND merchant_request_id IS NULL END),
  CONSTRAINT platform_payment_observation_shape CHECK (
    CASE WHEN kind = 'observed' THEN
      COALESCE(observation_status, '') IN ('pending','paid','failed','indeterminate','quarantined')
      AND COALESCE(event_id, '') <> '' AND COALESCE(fingerprint, '') <> ''
    ELSE observation_status IS NULL AND reported_status IS NULL
      AND (kind = 'contradicted' OR (event_id IS NULL AND fingerprint IS NULL)) END)
);
CREATE UNIQUE INDEX platform_payment_one_reservation ON public.platform_payment_journal(payment_id)
  WHERE kind = 'reserved';
CREATE UNIQUE INDEX platform_payment_one_claim ON public.platform_payment_journal(payment_id)
  WHERE kind = 'claimed';
CREATE UNIQUE INDEX platform_payment_one_dispatch ON public.platform_payment_journal(payment_id)
  WHERE kind = 'dispatched';
CREATE UNIQUE INDEX platform_payment_one_binding ON public.platform_payment_journal(payment_id)
  WHERE kind = 'bound';
CREATE UNIQUE INDEX platform_payment_provider_reference ON public.platform_payment_journal
  (provider, merchant, provider_ref) WHERE kind = 'bound';
CREATE INDEX platform_payment_scope ON public.platform_payment_journal(tenant_id, school_id, payment_id);
CREATE INDEX platform_payment_event ON public.platform_payment_journal
  (provider, merchant, event_id) WHERE kind = 'observed';

CREATE FUNCTION public.platform_payment_history_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN RAISE EXCEPTION 'PLATFORM_PAYMENT_HISTORY_IMMUTABLE'; END $$;
CREATE TRIGGER platform_payment_quotes_no_change BEFORE UPDATE OR DELETE ON public.platform_payment_quotes
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_history_immutable();
CREATE TRIGGER platform_payment_quotes_no_truncate BEFORE TRUNCATE ON public.platform_payment_quotes
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_payment_history_immutable();
CREATE TRIGGER platform_payment_journal_no_change BEFORE UPDATE OR DELETE ON public.platform_payment_journal
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_history_immutable();
CREATE TRIGGER platform_payment_journal_no_truncate BEFORE TRUNCATE ON public.platform_payment_journal
  FOR EACH STATEMENT EXECUTE FUNCTION public.platform_payment_history_immutable();

CREATE FUNCTION public.platform_payment_quote_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.subscription_payments p
    JOIN public.subscription_invoices i ON i.id = p.invoice_id AND i.tenant_id = p.tenant_id
    JOIN public.schools s ON s.id = NEW.school_id AND s.tenant_id = p.tenant_id
    WHERE p.id = NEW.payment_id AND p.invoice_id = NEW.invoice_id AND p.tenant_id = NEW.tenant_id
      AND p.status = 'pending' AND i.status IN ('pending','partial','overdue') AND p.amount * 100 = NEW.amount_minor
      AND p.currency = NEW.currency AND i.currency = NEW.currency AND upper(s.country) = NEW.country
      AND p.amount <= i.total_amount - COALESCE((SELECT sum(c.amount) FROM public.subscription_payments c
        WHERE c.tenant_id = NEW.tenant_id AND c.invoice_id = NEW.invoice_id AND c.status = 'completed'), 0)
      AND ((NEW.country = 'KE' AND p.payment_method = 'mpesa' AND NEW.currency = 'KES')
        OR (NEW.country <> 'KE' AND p.payment_method = 'card' AND NEW.currency = 'USD'))
  ) THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_payment_quote_binding BEFORE INSERT ON public.platform_payment_quotes
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_quote_guard();

CREATE FUNCTION public.platform_payment_journal_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE original public.platform_payment_journal; q public.platform_payment_quotes;
  next_sequence integer; conflict public.platform_payment_journal; settled_event text;
  in_scope boolean := false;
BEGIN
  -- Practice throughput is deliberately serialized globally: cross-intent event
  -- contradictions and both append-only quarantine facts commit atomically.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:platform-payment-journal', 0));
  SELECT COALESCE(max(sequence),0)+1 INTO next_sequence FROM public.platform_payment_journal
    WHERE payment_id = NEW.payment_id;
  IF NEW.sequence <> next_sequence THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_SEQUENCE_CONFLICT'; END IF;
  SELECT * INTO q FROM public.platform_payment_quotes WHERE payment_id = NEW.payment_id
    AND tenant_id = NEW.tenant_id AND school_id = NEW.school_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  SELECT * INTO original FROM public.platform_payment_journal
    WHERE payment_id = NEW.payment_id AND kind = 'reserved';
  IF NEW.kind = 'reserved' THEN
    -- The quote is the only copy of what is owed; the row carries none of it.
    IF original.payment_id IS NOT NULL OR NEW.sequence <> 1 OR
      ((q.country = 'KE') IS DISTINCT FROM (NEW.provider = 'mpesa')) OR
      (q.country <> 'KE' AND NEW.provider <> 'stripe')
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  ELSE
    IF original.payment_id IS NULL OR original.tenant_id <> NEW.tenant_id OR original.school_id <> NEW.school_id
      OR original.provider <> NEW.provider OR original.merchant <> NEW.merchant
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  END IF;
  IF NEW.kind = 'dispatched' AND NOT EXISTS (
    SELECT 1 FROM public.platform_payment_journal WHERE payment_id = NEW.payment_id AND kind = 'claimed'
  ) THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  IF NEW.kind = 'bound' AND (
    NOT EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE payment_id = NEW.payment_id AND kind = 'claimed')
    OR COALESCE(NEW.provider_ref,'') = ''
    OR NEW.merchant_request_id IS NULL
  ) THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  IF NEW.kind = 'observed' THEN
    IF COALESCE(NEW.observation_status,'') NOT IN ('pending','paid','failed','indeterminate','quarantined')
      OR COALESCE(NEW.event_id,'') = ''
      OR COALESCE(NEW.fingerprint,'') = ''
      OR (NEW.observation_status <> 'indeterminate' AND NOT EXISTS (
        SELECT 1 FROM public.platform_payment_journal WHERE payment_id = NEW.payment_id AND kind = 'bound'))
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
    settled_event := NEW.event_id;
    IF settled_event <> 'initiation:unknown' THEN
      FOR conflict IN SELECT DISTINCT ON (payment_id) * FROM public.platform_payment_journal
        WHERE provider = NEW.provider AND merchant = NEW.merchant AND payment_id <> NEW.payment_id
          AND kind = 'observed' AND event_id = settled_event
      LOOP
        in_scope := in_scope OR (conflict.tenant_id = NEW.tenant_id AND conflict.school_id = NEW.school_id);
        INSERT INTO public.platform_payment_journal(payment_id,tenant_id,school_id,sequence,provider,merchant,
            kind,actor,occurred_at,event_id,fingerprint)
          SELECT conflict.payment_id,conflict.tenant_id,conflict.school_id,COALESCE(max(sequence),0)+1,
            conflict.provider,conflict.merchant,'contradicted','provider',NEW.occurred_at,settled_event,NEW.fingerprint
          FROM public.platform_payment_journal WHERE payment_id = conflict.payment_id;
      END LOOP;
      IF FOUND THEN
        IF in_scope THEN
          INSERT INTO public.platform_payment_journal(payment_id,tenant_id,school_id,sequence,provider,merchant,
              kind,actor,occurred_at,event_id,fingerprint)
            VALUES (NEW.payment_id,NEW.tenant_id,NEW.school_id,NEW.sequence,NEW.provider,NEW.merchant,
              'contradicted','provider',NEW.occurred_at,settled_event,NEW.fingerprint);
        END IF;
        RETURN NULL;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER platform_payment_journal_binding BEFORE INSERT ON public.platform_payment_journal
  FOR EACH ROW EXECUTE FUNCTION public.platform_payment_journal_guard();

ALTER TABLE public.platform_payment_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_payment_journal ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_payment_quotes, public.platform_payment_journal FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.platform_payment_quotes, public.platform_payment_journal TO service_role;
REVOKE ALL ON FUNCTION public.platform_payment_history_immutable(), public.platform_payment_quote_guard(),
  public.platform_payment_journal_guard() FROM PUBLIC, anon, authenticated;
COMMENT ON TABLE public.platform_payment_quotes IS 'TENANT transactional: immutable server quote plus SaaS reservation; no school fee data';
COMMENT ON TABLE public.platform_payment_journal IS 'TENANT transactional append-only SaaS payment/audit facts; callback locate is CONTROL_PLANE and requires independent application admission';
COMMIT;
