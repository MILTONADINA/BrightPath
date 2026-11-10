-- feature-36 FR-002 (BP-QUOTA-RESERVATION-001): held-seat reconciliation.
--
-- A HELD seat unit whose provisioning saga has ended is decided by the
-- reconciliation sweep: COMMIT when the invite is proven effected, RELEASE with
-- the NOT_EFFECTED proof when it is proven not effected, otherwise it stays
-- HELD and the next check is recorded. The three columns below hold the bounded
-- retry state. reconcile_indeterminate_at marks a unit that exhausted its checks
-- and is surfaced to the operator. Rows are never deleted and the table keeps
-- its tenant_id scope and RLS (see 20261110090830_seat_quota_reservations.sql).
BEGIN;

ALTER TABLE public.quota_reservations
  ADD COLUMN IF NOT EXISTS reconcile_attempts integer NOT NULL DEFAULT 0
    CHECK (reconcile_attempts >= 0),
  ADD COLUMN IF NOT EXISTS next_check_at timestamptz,
  ADD COLUMN IF NOT EXISTS reconcile_indeterminate_at timestamptz;

CREATE INDEX IF NOT EXISTS quota_reservations_reconcile_due_idx
  ON public.quota_reservations (next_check_at)
  WHERE state = 'HELD' AND reconcile_indeterminate_at IS NULL;

COMMIT;
