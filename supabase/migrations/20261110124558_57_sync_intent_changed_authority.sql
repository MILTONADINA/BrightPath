-- BP-OFFLINE-SEND-001 FR-013 (BP-BLUEPRINT-0313-R01/R02-AC-001).
-- An intent refused because its captured authority (school, role set, release
-- profile version, roster version) no longer holds is recorded as the terminal
-- status CHANGED_AUTHORITY, with no effect, so authenticated status
-- (GET /sync/operations/:intentId/status) distinguishes it after reconnect and
-- a replay of the same intent id can never commit.
-- No new table: RLS and the deny-direct policy on sync_operation_intents are
-- unchanged (created in 20261110150708_sync_operation_intents.sql).
BEGIN;

ALTER TABLE public.sync_operation_intents
  DROP CONSTRAINT IF EXISTS sync_operation_intents_status_check;

ALTER TABLE public.sync_operation_intents
  ADD CONSTRAINT sync_operation_intents_status_check
  CHECK (status IN ('PENDING', 'COMMITTED', 'CHANGED_AUTHORITY'));

-- Static restatement (idempotent): RLS stays enabled on the table.
ALTER TABLE public.sync_operation_intents ENABLE ROW LEVEL SECURITY;

COMMIT;
