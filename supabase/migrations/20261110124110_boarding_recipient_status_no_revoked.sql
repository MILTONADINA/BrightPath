-- BP-BOARDING-HANDOVER-001 (FR-007): the spec names no revoke operation for
-- boarding recipient authorizations, so the 'revoked' state is unreachable and
-- is removed from the status CHECK (CTO decision 2026-11-10). Existing rows
-- must already be 'active' or 'disputed'; the ALTER fails loudly otherwise.

ALTER TABLE public.boarding_recipient_authorizations
  DROP CONSTRAINT IF EXISTS boarding_recipient_authorizations_status_check;

ALTER TABLE public.boarding_recipient_authorizations
  ADD CONSTRAINT boarding_recipient_authorizations_status_check
    CHECK (status IN ('active', 'disputed'));
