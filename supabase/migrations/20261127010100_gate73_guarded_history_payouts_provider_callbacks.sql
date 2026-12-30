-- Gate [73] part 5 (INV-TENANCY-030, feature 75 FR-004/FR-013, feature 55
-- FR-004/FR-005, feature 14 FR-015): guarded history for payouts,
-- provider_callback_receipts and provider_callback_reconciliations.
--
-- These rows hold money and provider facts, but the backend writes declared
-- transitions into them, so a blanket append-only trigger would break the
-- product:
--   payouts                            provider-operation-records.helper.ts
--                                      recordOperationRecordStatus(): status
--                                      and updated_at mirror the intent.
--   provider_callback_receipts         provider-callback-receipt-store.helper.ts
--                                      (duplicate delivery: one more nonce and
--                                      duplicate_count + 1) and
--                                      provider-callback-reconciliation.service.ts
--                                      (state -> outcome, version + 1).
--   provider_callback_reconciliations  provider-callback-reconciliation.service.ts
--                                      (outcome and actor_id set where outcome
--                                      IS NULL).
-- Each table gets a BEFORE UPDATE OR DELETE guard that raises for every change
-- except those transitions, plus a BEFORE TRUNCATE guard. The guard compares
-- the whole row as jsonb minus the columns a transition MAY change, so a column
-- added later is immutable by default. A row-identical UPDATE is let through.
--
-- payouts (FR-004 "A valid payout MUST advance only through declared states";
-- FR-013 exact minor units with explicit currency): amount, currency, recipient,
-- intent and effect bindings, scope and created_at never change. status may
-- only move forward in the declared PAYOUT machine
-- (OPERATION_STATE_MACHINES.PAYOUT in
-- backend/src/common/graph-provider-money-messages-identity-policy-helper.ts:
-- REQUESTED -> AWAITING_PROVIDER | FAILED; AWAITING_PROVIDER -> SUCCEEDED |
-- FAILED | INDETERMINATE; INDETERMINATE -> SUCCEEDED | FAILED). The record
-- mirrors its intent and is not written on the AWAITING_PROVIDER claim, so the
-- guard admits every state reachable forward in that machine, never a backward,
-- terminal-leaving or REVOKED move. updated_at may change with or without a
-- status change (the helper rewrites it when the state is unchanged). No delete.
--
-- provider_callback_receipts (feature 55 data model: state RECEIVED, APPLIED,
-- DUPLICATE, CONFLICT, RECONCILED, REJECTED_LATE ... version): event identity,
-- digest, provider, account, environment, key, received/verified times,
-- retained result and intent/effect never change. Two transitions only:
--   duplicate delivery  state and version unchanged, duplicate_count + 1 and
--                       delivery_nonces = last 16 of (old nonces || one nonce);
--   reconciliation      state RECEIVED | CONFLICT | DUPLICATE ->
--                       RECONCILED | REJECTED_LATE with version + 1, nonces and
--                       count unchanged.
-- updated_at may change with either. No delete.
--
-- provider_callback_reconciliations (FR-005 "a late or conflicting callback MUST
-- be recorded and routed to reconciliation"): outcome may be set once from NULL,
-- in the same update that names the deciding actor (actor_id set from NULL, or
-- kept when already that actor). Nothing else changes. No delete.
--
-- Parent deletes: payouts has no cascading parent. The two callback tables
-- cascade from tenants and organizations (and reconciliations from receipts).
-- The DELETE guard has no bypass, exactly like the accepted feature 14 history
-- tables tenant_config_versions and membership_end_events, which cascade from
-- tenants and whose raising trigger refuses the cascaded delete as well. No
-- backend non-test path hard-deletes a tenant or an organization
-- (platform-tenant-decommission.helper.ts is a status flip).
--
-- Static DDL only (no DO, no EXECUTE). No data is changed.
--
-- Restore path: forward-only. To revert, a later migration drops the six
-- triggers (<table>_history_guard, <table>_no_truncate) and the three
-- functions public.bp_payouts_history_guard(),
-- public.bp_provider_callback_receipts_history_guard() and
-- public.bp_provider_callback_reconciliations_history_guard(). No table, column
-- or row is altered, so reverting loses no data.
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_payouts_history_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  changeable CONSTANT text[] := ARRAY['status', 'updated_at'];
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'payouts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = lower(TG_OP) || '_refused';
  END IF;
  IF to_jsonb(NEW) = to_jsonb(OLD) THEN
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - changeable) IS DISTINCT FROM (to_jsonb(OLD) - changeable) THEN
    RAISE EXCEPTION 'payouts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'payout_fact_immutable';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NOT (
       (OLD.status = 'REQUESTED'
          AND NEW.status IN ('AWAITING_PROVIDER', 'INDETERMINATE', 'SUCCEEDED', 'FAILED'))
    OR (OLD.status = 'AWAITING_PROVIDER'
          AND NEW.status IN ('INDETERMINATE', 'SUCCEEDED', 'FAILED'))
    OR (OLD.status = 'INDETERMINATE'
          AND NEW.status IN ('SUCCEEDED', 'FAILED'))
  ) THEN
    RAISE EXCEPTION 'payouts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'status_transition_undeclared';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bp_payouts_history_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS payouts_history_guard ON public.payouts;
CREATE TRIGGER payouts_history_guard
  BEFORE UPDATE OR DELETE ON public.payouts
  FOR EACH ROW EXECUTE FUNCTION public.bp_payouts_history_guard();

DROP TRIGGER IF EXISTS payouts_no_truncate ON public.payouts;
CREATE TRIGGER payouts_no_truncate
  BEFORE TRUNCATE ON public.payouts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_payouts_history_guard();

CREATE OR REPLACE FUNCTION public.bp_provider_callback_receipts_history_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  changeable CONSTANT text[] := ARRAY[
    'state', 'version', 'delivery_nonces', 'duplicate_count', 'updated_at'
  ];
  appended char(64)[];
  expected char(64)[];
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'provider_callback_receipts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = lower(TG_OP) || '_refused';
  END IF;
  IF to_jsonb(NEW) = to_jsonb(OLD) THEN
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - changeable) IS DISTINCT FROM (to_jsonb(OLD) - changeable) THEN
    RAISE EXCEPTION 'provider_callback_receipts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'receipt_fact_immutable';
  END IF;
  IF NEW.state IS NOT DISTINCT FROM OLD.state
     AND NEW.version IS NOT DISTINCT FROM OLD.version THEN
    IF NEW.delivery_nonces IS NOT DISTINCT FROM OLD.delivery_nonces
       AND NEW.duplicate_count IS NOT DISTINCT FROM OLD.duplicate_count THEN
      RETURN NEW;
    END IF;
    IF NEW.duplicate_count IS DISTINCT FROM OLD.duplicate_count + 1
       OR coalesce(cardinality(NEW.delivery_nonces), 0) = 0 THEN
      RAISE EXCEPTION 'provider_callback_receipts.history_guard'
        USING ERRCODE = 'check_violation', DETAIL = 'duplicate_delivery_shape';
    END IF;
    appended := OLD.delivery_nonces || NEW.delivery_nonces[cardinality(NEW.delivery_nonces)];
    expected := appended[greatest(1, cardinality(appended) - 15):cardinality(appended)];
    IF NEW.delivery_nonces IS DISTINCT FROM expected THEN
      RAISE EXCEPTION 'provider_callback_receipts.history_guard'
        USING ERRCODE = 'check_violation', DETAIL = 'duplicate_delivery_shape';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.delivery_nonces IS DISTINCT FROM OLD.delivery_nonces
     OR NEW.duplicate_count IS DISTINCT FROM OLD.duplicate_count
     OR OLD.state NOT IN ('RECEIVED', 'CONFLICT', 'DUPLICATE')
     OR NEW.state NOT IN ('RECONCILED', 'REJECTED_LATE')
     OR NEW.version IS DISTINCT FROM OLD.version + 1 THEN
    RAISE EXCEPTION 'provider_callback_receipts.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'state_transition_undeclared';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bp_provider_callback_receipts_history_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS provider_callback_receipts_history_guard ON public.provider_callback_receipts;
CREATE TRIGGER provider_callback_receipts_history_guard
  BEFORE UPDATE OR DELETE ON public.provider_callback_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_provider_callback_receipts_history_guard();

DROP TRIGGER IF EXISTS provider_callback_receipts_no_truncate ON public.provider_callback_receipts;
CREATE TRIGGER provider_callback_receipts_no_truncate
  BEFORE TRUNCATE ON public.provider_callback_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_provider_callback_receipts_history_guard();

CREATE OR REPLACE FUNCTION public.bp_provider_callback_reconciliations_history_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  changeable CONSTANT text[] := ARRAY['outcome', 'actor_id'];
BEGIN
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'provider_callback_reconciliations.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = lower(TG_OP) || '_refused';
  END IF;
  IF to_jsonb(NEW) = to_jsonb(OLD) THEN
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - changeable) IS DISTINCT FROM (to_jsonb(OLD) - changeable) THEN
    RAISE EXCEPTION 'provider_callback_reconciliations.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'reconciliation_fact_immutable';
  END IF;
  IF OLD.outcome IS NOT NULL
     OR NEW.outcome IS NULL
     OR NEW.actor_id IS NULL
     OR (OLD.actor_id IS NOT NULL AND NEW.actor_id IS DISTINCT FROM OLD.actor_id) THEN
    RAISE EXCEPTION 'provider_callback_reconciliations.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'outcome_once';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bp_provider_callback_reconciliations_history_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS provider_callback_reconciliations_history_guard ON public.provider_callback_reconciliations;
CREATE TRIGGER provider_callback_reconciliations_history_guard
  BEFORE UPDATE OR DELETE ON public.provider_callback_reconciliations
  FOR EACH ROW EXECUTE FUNCTION public.bp_provider_callback_reconciliations_history_guard();

DROP TRIGGER IF EXISTS provider_callback_reconciliations_no_truncate ON public.provider_callback_reconciliations;
CREATE TRIGGER provider_callback_reconciliations_no_truncate
  BEFORE TRUNCATE ON public.provider_callback_reconciliations
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_provider_callback_reconciliations_history_guard();

COMMIT;
