-- INV-TENANCY-030 (feature 14 FR-015), gate [73] verifier part 5: the committed
-- result of a native offline intent receipt never changes.
--
-- native_offline_intent_receipts (20261110124447_25_native_offline_intent_receipts.sql)
-- was registered as mutable STATE in scripts/migration-review-registry.json. The
-- specifications say its result is a result of record:
--   - features/feature-25-native-offline-journeys.md FR-009: after a lost
--     response both clients "MUST retain the same `intent_id`, server-issued
--     `effect_id` set and reconciliation identity";
--   - the same file, Gherkin (BP-BLUEPRINT-0390-AC-001): "the idempotent replay
--     returns the one existing result, not a duplicate-conflict error"; Controls:
--     "idempotent replay returning the one result"; failure table "Duplicate
--     request | key + digest match | Same result, not a conflict error | Existing
--     result returned";
--   - features/feature-57-api-sync.md: "The same intent is sent from two devices
--     of one user: one effect; the second returns the same result."
-- So the table is guarded history with declared transitions (the pattern of
-- 20261127010050 / 20261127010100): the intent identity, request digest and
-- reconciliation identity never change; the state only moves forward
-- (received -> committed | indeterminate | failed, indeterminate -> committed |
-- failed); a committed or failed receipt is final, its result immutable; the
-- server-issued effect_ids may only grow before the receipt is final; no row is
-- deleted (also not by a tenant or organization cascade, as for feature 14's own
-- history tables) and the table refuses TRUNCATE.
--
-- Today the backend only creates and reads these rows
-- (backend/src/sync/native-offline-journeys.helper.ts registerIntent, readStatus);
-- no backend, Edge Function, seed or SQL path updates or deletes them.
--
-- Pattern: one plpgsql guard with SET search_path = '', EXECUTE revoked from
-- PUBLIC, anon and authenticated, raising 'native_offline_intent_receipts.history_guard'
-- with ERRCODE check_violation and a stable DETAIL token; one BEFORE UPDATE OR
-- DELETE row trigger and one BEFORE TRUNCATE statement trigger on that function.
-- Static statements only.
--
-- Forward recovery: additive. The file only adds one function and two triggers;
-- reverting it is a new migration that drops the two triggers and the function
-- (and, for the gate, restores the STATE registry entry with its pin). No row,
-- column or constraint is touched.

BEGIN;

CREATE OR REPLACE FUNCTION public.bp_native_offline_intent_receipts_history_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  changeable CONSTANT text[] := ARRAY['state', 'effect_ids', 'updated_at'];
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'native_offline_intent_receipts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = lower(TG_OP) || '_refused';
  END IF;
  IF to_jsonb(NEW) = to_jsonb(OLD) THEN
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - changeable) IS DISTINCT FROM (to_jsonb(OLD) - changeable) THEN
    RAISE EXCEPTION 'native_offline_intent_receipts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'intent_identity_immutable';
  END IF;
  IF OLD.state IN ('committed', 'failed') THEN
    RAISE EXCEPTION 'native_offline_intent_receipts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'final_result_immutable';
  END IF;
  IF NEW.state IS DISTINCT FROM OLD.state
     AND NOT (
       (OLD.state = 'received' AND NEW.state IN ('committed', 'indeterminate', 'failed'))
       OR (OLD.state = 'indeterminate' AND NEW.state IN ('committed', 'failed'))
     ) THEN
    RAISE EXCEPTION 'native_offline_intent_receipts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'state_forward_only';
  END IF;
  IF NOT (NEW.effect_ids @> OLD.effect_ids) THEN
    RAISE EXCEPTION 'native_offline_intent_receipts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'effect_ids_retained';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bp_native_offline_intent_receipts_history_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS native_offline_intent_receipts_history_guard ON public.native_offline_intent_receipts;
CREATE TRIGGER native_offline_intent_receipts_history_guard
  BEFORE UPDATE OR DELETE ON public.native_offline_intent_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_native_offline_intent_receipts_history_guard();

DROP TRIGGER IF EXISTS native_offline_intent_receipts_no_truncate ON public.native_offline_intent_receipts;
CREATE TRIGGER native_offline_intent_receipts_no_truncate
  BEFORE TRUNCATE ON public.native_offline_intent_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_native_offline_intent_receipts_history_guard();

COMMIT;
