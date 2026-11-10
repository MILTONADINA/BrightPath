-- BP-BOARDING-LEAVE-APPROVE-001 / BP-BOARDING-LEAVE-APPROVE-AC-001 (FR-005,
-- FR-012): a leave decision is a ZERO_OR_ONE effect bound to the client
-- intent_id. The effect_digest is the SHA-256 of the actor, leave, decision,
-- reason and custody snapshot the decision was made on. A replay of the same
-- intent with the same digest returns the stored decision; the same intent
-- with any other digest is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
--
-- Expand-only: one nullable column on an existing tenant-scoped table. Rows
-- written before this column carry NULL and are never replayed by digest.
-- The table's RLS and deny-all policy are unchanged.

BEGIN;

ALTER TABLE public.boarding_leave_decisions
  ADD COLUMN IF NOT EXISTS effect_digest VARCHAR(64);

ALTER TABLE public.boarding_leave_decisions
  DROP CONSTRAINT IF EXISTS boarding_leave_decisions_effect_digest_check;

ALTER TABLE public.boarding_leave_decisions
  ADD CONSTRAINT boarding_leave_decisions_effect_digest_check
    CHECK (effect_digest IS NULL OR effect_digest ~ '^[0-9a-f]{64}$');

COMMIT;
