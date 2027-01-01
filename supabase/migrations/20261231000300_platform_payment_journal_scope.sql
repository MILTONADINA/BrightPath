-- INV-MONEY-271, INV-MONEY-027 and INV-TENANCY-030: replaces the journal trigger
-- function so every read names tenant and school and a replayed contradiction
-- appends nothing. The committed migration 20261231000100 is unchanged.
-- Forward recovery: replaces a trigger function and adds one index, no row moves; stop the platform writers and re-create the function in a later migration.
BEGIN;
-- A settling event id may settle one intent only, without the trigger ever
-- reading another tenant's row.
CREATE UNIQUE INDEX platform_payment_one_settlement_per_event ON public.platform_payment_journal
  (provider, merchant, event_id)
  WHERE kind = 'observed' AND observation_status = 'paid';
CREATE OR REPLACE FUNCTION public.platform_payment_journal_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE original public.platform_payment_journal; q public.platform_payment_quotes;
  next_sequence integer; conflict public.platform_payment_journal; settled_event text;
  conflicted boolean := false;
BEGIN
  -- Practice throughput is deliberately serialized globally: cross-intent event
  -- contradictions and both append-only quarantine facts commit atomically.
  PERFORM pg_advisory_xact_lock(hashtextextended('brightpath:platform-payment-journal', 0));
  SELECT COALESCE(max(sequence),0)+1 INTO next_sequence FROM public.platform_payment_journal
    WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id;
  IF NEW.sequence <> next_sequence THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_SEQUENCE_CONFLICT'; END IF;
  SELECT * INTO q FROM public.platform_payment_quotes WHERE payment_id = NEW.payment_id
    AND tenant_id = NEW.tenant_id AND school_id = NEW.school_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  SELECT * INTO original FROM public.platform_payment_journal
    WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id AND kind = 'reserved';
  IF NEW.kind = 'reserved' THEN
    -- The quote is the only copy of what is owed; the row carries none of it.
    IF original.payment_id IS NOT NULL OR NEW.sequence <> 1 OR
      ((q.country = 'KE') IS DISTINCT FROM (NEW.provider = 'mpesa')) OR
      (q.country <> 'KE' AND NEW.provider <> 'stripe')
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  ELSE
    IF original.payment_id IS NULL OR original.provider <> NEW.provider OR original.merchant <> NEW.merchant
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  END IF;
  IF NEW.kind = 'dispatched' AND NOT EXISTS (
    SELECT 1 FROM public.platform_payment_journal WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id AND kind = 'claimed'
  ) THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  IF NEW.kind = 'bound' AND (
    NOT EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id AND kind = 'claimed')
    OR COALESCE(NEW.provider_ref,'') = ''
    OR NEW.merchant_request_id IS NULL
  ) THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  IF NEW.kind = 'observed' THEN
    IF COALESCE(NEW.observation_status,'') NOT IN ('pending','paid','failed','indeterminate','quarantined')
      OR COALESCE(NEW.event_id,'') = ''
      OR COALESCE(NEW.fingerprint,'') = ''
      OR (NEW.observation_status <> 'indeterminate' AND NOT EXISTS (
        SELECT 1 FROM public.platform_payment_journal WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id AND kind = 'bound'))
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
    settled_event := NEW.event_id;
    IF settled_event <> 'initiation:unknown' THEN
      -- Only this tenant and school are read or marked. Reuse of a settled event
      -- id elsewhere is refused by platform_payment_one_settlement_per_event.
      FOR conflict IN SELECT DISTINCT ON (payment_id) * FROM public.platform_payment_journal
        WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id
          AND provider = NEW.provider AND merchant = NEW.merchant AND payment_id <> NEW.payment_id
          AND kind = 'observed' AND event_id = settled_event
      LOOP
        conflicted := true;
        -- A replayed identical contradiction appends no second fact.
        IF NOT EXISTS (SELECT 1 FROM public.platform_payment_journal
          WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = conflict.payment_id
            AND kind = 'contradicted' AND event_id = settled_event
            AND fingerprint = NEW.fingerprint)
        THEN
          INSERT INTO public.platform_payment_journal(payment_id,tenant_id,school_id,sequence,provider,merchant,
              kind,actor,occurred_at,event_id,fingerprint)
            SELECT conflict.payment_id,conflict.tenant_id,conflict.school_id,COALESCE(max(sequence),0)+1,
              conflict.provider,conflict.merchant,'contradicted','provider',NEW.occurred_at,settled_event,NEW.fingerprint
            FROM public.platform_payment_journal
            WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = conflict.payment_id;
        END IF;
      END LOOP;
      IF conflicted THEN
        IF NOT EXISTS (SELECT 1 FROM public.platform_payment_journal
          WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id
            AND kind = 'contradicted' AND event_id = settled_event
            AND fingerprint = NEW.fingerprint)
        THEN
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
COMMIT;
