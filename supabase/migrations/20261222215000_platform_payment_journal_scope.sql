-- INV-MONEY-271, INV-MONEY-027 and INV-TENANCY-030: replaces the journal trigger
-- function so every read names tenant and school and a replayed contradiction
-- appends nothing. The committed migration 20261222191000 is unchanged.
-- Forward recovery: replaces a trigger function and adds one index, no row moves; stop the platform writers and re-create the function in a later migration.
BEGIN;
-- A settling event id may settle one intent only, without the trigger ever
-- reading another tenant's row.
CREATE UNIQUE INDEX platform_payment_one_settlement_per_event ON public.platform_payment_journal
  (provider, merchant, (entry->'observation'->>'eventId'))
  WHERE entry->>'kind' = 'observed' AND entry->'observation'->>'status' = 'paid';
CREATE OR REPLACE FUNCTION public.platform_payment_journal_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE original public.platform_payment_journal; q public.platform_payment_quotes;
  next_sequence integer; conflict public.platform_payment_journal; event_id text;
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
    WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id AND entry->>'kind' = 'reserved';
  IF NEW.entry->>'kind' = 'reserved' THEN
    IF original.payment_id IS NOT NULL OR NEW.sequence <> 1 OR
      NEW.entry->'record' IS DISTINCT FROM jsonb_build_object(
        'expected', jsonb_build_object('paymentId',q.payment_id,'tenantId',q.tenant_id,'schoolId',q.school_id,
          'invoiceId',q.invoice_id,'quoteId',q.quote_id,'country',q.country,'currency',q.currency,
          'amountMinor',q.amount_minor::text),
        'provider',NEW.provider,'merchant',NEW.merchant,'binding',NULL,'status','pending') OR
      ((q.country = 'KE') IS DISTINCT FROM (NEW.provider = 'mpesa')) OR
      (q.country <> 'KE' AND NEW.provider <> 'stripe')
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  ELSE
    IF original.payment_id IS NULL OR original.provider <> NEW.provider OR original.merchant <> NEW.merchant
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  END IF;
  IF NEW.entry->>'kind' = 'dispatched' AND NOT EXISTS (
    SELECT 1 FROM public.platform_payment_journal WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id AND entry->>'kind' = 'claimed'
  ) THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  IF NEW.entry->>'kind' = 'bound' AND (
    NOT EXISTS (SELECT 1 FROM public.platform_payment_journal WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id AND entry->>'kind' = 'claimed')
    OR COALESCE(NEW.entry->'binding'->>'providerRef','') = ''
    OR NEW.entry->'binding'->>'merchantRequestId' IS NULL
  ) THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
  IF NEW.entry->>'kind' = 'observed' THEN
    IF COALESCE(NEW.entry->'observation'->>'status','') NOT IN ('pending','paid','failed','indeterminate','quarantined')
      OR COALESCE(NEW.entry->'observation'->>'eventId','') = ''
      OR COALESCE(NEW.entry->'observation'->>'fingerprint','') = ''
      OR (NEW.entry->'observation'->>'status' <> 'indeterminate' AND NOT EXISTS (
        SELECT 1 FROM public.platform_payment_journal WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id AND entry->>'kind' = 'bound'))
    THEN RAISE EXCEPTION 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH'; END IF;
    event_id := NEW.entry->'observation'->>'eventId';
    IF event_id <> 'initiation:unknown' THEN
      -- Only this tenant and school are read or marked. Reuse of a settled event
      -- id elsewhere is refused by platform_payment_one_settlement_per_event.
      FOR conflict IN SELECT DISTINCT ON (payment_id) * FROM public.platform_payment_journal
        WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id
          AND provider = NEW.provider AND merchant = NEW.merchant AND payment_id <> NEW.payment_id
          AND entry->>'kind' = 'observed' AND entry->'observation'->>'eventId' = event_id
      LOOP
        conflicted := true;
        -- A replayed identical contradiction appends no second fact.
        IF NOT EXISTS (SELECT 1 FROM public.platform_payment_journal
          WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = conflict.payment_id
            AND entry->>'kind' = 'contradicted' AND entry->>'eventId' = event_id
            AND entry->>'fingerprint' = NEW.entry->'observation'->>'fingerprint')
        THEN
          INSERT INTO public.platform_payment_journal(payment_id,tenant_id,school_id,sequence,provider,merchant,entry)
            SELECT conflict.payment_id,conflict.tenant_id,conflict.school_id,COALESCE(max(sequence),0)+1,
              conflict.provider,conflict.merchant,jsonb_build_object('kind','contradicted','actor','provider',
                'at',NEW.entry->>'at','eventId',event_id,'fingerprint',NEW.entry->'observation'->>'fingerprint')
            FROM public.platform_payment_journal
            WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = conflict.payment_id;
        END IF;
      END LOOP;
      IF conflicted THEN
        IF NOT EXISTS (SELECT 1 FROM public.platform_payment_journal
          WHERE tenant_id = NEW.tenant_id AND school_id = NEW.school_id AND payment_id = NEW.payment_id
            AND entry->>'kind' = 'contradicted' AND entry->>'eventId' = event_id
            AND entry->>'fingerprint' = NEW.entry->'observation'->>'fingerprint')
        THEN
          INSERT INTO public.platform_payment_journal(payment_id,tenant_id,school_id,sequence,provider,merchant,entry)
            VALUES (NEW.payment_id,NEW.tenant_id,NEW.school_id,NEW.sequence,NEW.provider,NEW.merchant,
              jsonb_build_object('kind','contradicted','actor','provider','at',NEW.entry->>'at',
                'eventId',event_id,'fingerprint',NEW.entry->'observation'->>'fingerprint'));
        END IF;
        RETURN NULL;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;
COMMIT;
