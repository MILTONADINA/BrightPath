-- Feature 75 (J196): a revocation keeps who revoked a provider decision and why.
-- Both columns are nullable: decisions that are still in force have neither.
-- Restore path: ALTER TABLE public.provider_operation_decisions
--   DROP COLUMN revocation_reason, DROP COLUMN revoked_by;
ALTER TABLE public.provider_operation_decisions
  ADD COLUMN revoked_by uuid,
  ADD COLUMN revocation_reason text
    CONSTRAINT provider_operation_decisions_revocation_reason_check
    CHECK (char_length(btrim(revocation_reason)) BETWEEN 1 AND 500);
