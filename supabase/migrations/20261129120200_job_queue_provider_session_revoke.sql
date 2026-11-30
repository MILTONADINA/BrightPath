-- Feature 42 FR-015 ("ambiguous provider logout reconciled") / FR-016: a
-- password recovery or change records, in its fence transaction, a durable
-- "provider revoke owed" job on the existing transactional outbox
-- (public.job_queue, FR-001/FR-005 of feature 95). The drain retries it with
-- the operation's bounded attempts and dead-letters it when they are spent.
-- The closed queue catalogue of 20260529000000_job_queue.sql admits only
-- email, report, sms and import; this adds the one new operation.
--
-- Scope: no table is created and no grant or policy changes. job_queue keeps
-- RLS enabled with no client grant; the owed job is a global system job
-- (tenant_id, organization_id and actor_user_id NULL: the closed catalogue
-- class the job gate admits for global jobs), its identity is server-derived
-- from the verified recovery link or the authenticated caller, never from a
-- request field, and its payload carries references only.
--
-- Restore path: forward-only. A rollback is a new migration that first
-- completes or cancels every 'provider-session-revoke' row (otherwise the
-- narrower CHECK cannot be validated) and then restores the four-value CHECK.
BEGIN;

ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_queue_check;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_queue_check
  CHECK (queue IN ('email', 'report', 'sms', 'import', 'provider-session-revoke'));

COMMIT;
