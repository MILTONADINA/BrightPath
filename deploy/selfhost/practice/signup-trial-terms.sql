-- PRACTICE STACK ONLY. The published price list, country region map and trial
-- terms that self sign-up reads (INV-AUTHZ-561). Without an approved version of
-- each, sign-up refuses with SCHOOL_TRIAL_OFFER_UNAVAILABLE.
--
-- PROVISIONAL dev/test default: it republishes the unapproved practice values
-- of version 1 through the product's own draft and approve functions, as two
-- synthetic practice actors. It is no operator decision and approves nothing
-- outside a practice stack. Applied by hand only; applying it again is harmless,
-- and a kind an operator has already published is left alone.
DO $$
DECLARE
  drafter constant uuid := 'aaaaaaaa-0000-4000-8000-000000000001';
  approver constant uuid := 'aaaaaaaa-0000-4000-8000-000000000002';
  item record;
  answer jsonb;
BEGIN
  FOR item IN
    SELECT 'price_list' AS kind, payload FROM public.platform_price_list_versions WHERE version = 1
    UNION ALL SELECT 'region_map', payload FROM public.platform_region_map_versions WHERE version = 1
    UNION ALL SELECT 'trial_terms', payload FROM public.platform_trial_term_versions WHERE version = 1
  LOOP
    CONTINUE WHEN EXISTS (SELECT 1 FROM public.platform_price_approvals a WHERE a.kind = item.kind);
    answer := public.platform_price_draft(item.kind, clock_timestamp() + interval '1 second',
      item.payload, drafter, 'practice-signup-' || item.kind || '-draft');
    IF NOT (answer->>'ok')::boolean THEN
      RAISE EXCEPTION 'practice trial terms seed: draft of % refused: %', item.kind, answer->>'reason';
    END IF;
    answer := public.platform_price_approve((answer->'document'->>'id')::uuid, approver,
      'practice-signup-' || item.kind || '-approve');
    IF NOT (answer->>'ok')::boolean THEN
      RAISE EXCEPTION 'practice trial terms seed: approval of % refused: %', item.kind, answer->>'reason';
    END IF;
  END LOOP;
END $$;
