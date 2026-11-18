-- op-rls (2026-11-18), review follow-up: platform_audit_log is a
-- PLATFORM_CONTROL_PLANE table with no tenant_id, so it must never name a
-- school (a school is tenant data). The backend writer always stores NULL
-- (audit-platform-chain.helper.ts); this CHECK makes the database refuse any
-- other value. The table is new (20261117190000) and its only writer has
-- always passed NULL, so no existing row violates it.
-- Reversal: ALTER TABLE public.platform_audit_log DROP CONSTRAINT platform_audit_log_no_school;
BEGIN;

ALTER TABLE public.platform_audit_log
  ADD CONSTRAINT platform_audit_log_no_school CHECK (school_id IS NULL);

COMMIT;
