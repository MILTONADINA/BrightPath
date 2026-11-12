-- Feature 18 legacy finance defaults (features/feature-18-finance-adjustments.md,
-- FR-009, FR-013, FR-025, FR-028).
--
-- FR-013 / FR-025: reminders are disabled by default and each needs its own
-- approved policy. A new fee_reminder_rules row is therefore inactive unless
-- the creator explicitly enables it; the backend also treats a legacy NULL
-- is_active as disabled and gates every dispatch on an approved reminder
-- policy, so no existing row is rewritten here.
--
-- FR-013: penalties are disabled by default. payment_plans.late_fee_percentage
-- loses its compiled 0 default so no penalty rate is ever implied by omission.
--
-- FR-009: money carries an explicit ISO 4217 currency. payment_plans.currency
-- loses its compiled 'USD' default; the legacy POST /finance/payment-plans
-- service now supplies the linked invoice's currency or refuses the request.
--
-- Static statements only; no table is created, so RLS is unchanged.
-- Rollback (restores the previous compiled defaults):
--   ALTER TABLE public.fee_reminder_rules ALTER COLUMN is_active SET DEFAULT true;
--   ALTER TABLE public.payment_plans ALTER COLUMN late_fee_percentage SET DEFAULT 0;
--   ALTER TABLE public.payment_plans ALTER COLUMN currency SET DEFAULT 'USD';
BEGIN;

ALTER TABLE public.fee_reminder_rules
  ALTER COLUMN is_active SET DEFAULT false;

ALTER TABLE public.payment_plans
  ALTER COLUMN late_fee_percentage DROP DEFAULT;

ALTER TABLE public.payment_plans
  ALTER COLUMN currency DROP DEFAULT;

COMMIT;
