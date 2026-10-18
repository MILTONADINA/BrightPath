-- INV-TENANCY-010: these tables have RLS enabled and no policy (deny-all to
-- anon/authenticated by default). The backend reaches them through service_role,
-- which bypasses RLS. This states the deny explicitly and is behaviour-neutral:
-- it grants nothing and changes no existing access. It lets the migration RLS
-- lint (scripts/check-migration-rls.mjs) see the intended posture and retires
-- the matching entries from scripts/migration-rls-baseline.json.
BEGIN;

ALTER TABLE public.announcement_department_recipients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS announcement_department_recipients_deny_direct ON public.announcement_department_recipients;
CREATE POLICY announcement_department_recipients_deny_direct ON public.announcement_department_recipients
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.bff_login_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bff_login_attempts_deny_direct ON public.bff_login_attempts;
CREATE POLICY bff_login_attempts_deny_direct ON public.bff_login_attempts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.bff_session_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bff_session_events_deny_direct ON public.bff_session_events;
CREATE POLICY bff_session_events_deny_direct ON public.bff_session_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.bff_session_handle_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bff_session_handle_history_deny_direct ON public.bff_session_handle_history;
CREATE POLICY bff_session_handle_history_deny_direct ON public.bff_session_handle_history
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.bff_session_principals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bff_session_principals_deny_direct ON public.bff_session_principals;
CREATE POLICY bff_session_principals_deny_direct ON public.bff_session_principals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.bff_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bff_sessions_deny_direct ON public.bff_sessions;
CREATE POLICY bff_sessions_deny_direct ON public.bff_sessions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.bulk_import_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bulk_import_jobs_deny_direct ON public.bulk_import_jobs;
CREATE POLICY bulk_import_jobs_deny_direct ON public.bulk_import_jobs
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.bulk_import_row_effects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bulk_import_row_effects_deny_direct ON public.bulk_import_row_effects;
CREATE POLICY bulk_import_row_effects_deny_direct ON public.bulk_import_row_effects
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.dunning_dispatches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS dunning_dispatches_deny_direct ON public.dunning_dispatches;
CREATE POLICY dunning_dispatches_deny_direct ON public.dunning_dispatches
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.file_upload_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS file_upload_intents_deny_direct ON public.file_upload_intents;
CREATE POLICY file_upload_intents_deny_direct ON public.file_upload_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.finance_materialization_generations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS finance_materialization_generations_deny_direct ON public.finance_materialization_generations;
CREATE POLICY finance_materialization_generations_deny_direct ON public.finance_materialization_generations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.grade_release_notification_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS grade_release_notification_claims_deny_direct ON public.grade_release_notification_claims;
CREATE POLICY grade_release_notification_claims_deny_direct ON public.grade_release_notification_claims
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS idempotency_keys_deny_direct ON public.idempotency_keys;
CREATE POLICY idempotency_keys_deny_direct ON public.idempotency_keys
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.job_queue ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS job_queue_deny_direct ON public.job_queue;
CREATE POLICY job_queue_deny_direct ON public.job_queue
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.lab_maintenance_tenant_quarantine ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lab_maintenance_tenant_quarantine_deny_direct ON public.lab_maintenance_tenant_quarantine;
CREATE POLICY lab_maintenance_tenant_quarantine_deny_direct ON public.lab_maintenance_tenant_quarantine
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.mfa_backup_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS mfa_backup_codes_deny_direct ON public.mfa_backup_codes;
CREATE POLICY mfa_backup_codes_deny_direct ON public.mfa_backup_codes
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.rate_limit ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rate_limit_deny_direct ON public.rate_limit;
CREATE POLICY rate_limit_deny_direct ON public.rate_limit
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.realtime_event_retention ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS realtime_event_retention_deny_direct ON public.realtime_event_retention;
CREATE POLICY realtime_event_retention_deny_direct ON public.realtime_event_retention
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.realtime_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS realtime_events_deny_direct ON public.realtime_events;
CREATE POLICY realtime_events_deny_direct ON public.realtime_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.session_reauth_proofs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS session_reauth_proofs_deny_direct ON public.session_reauth_proofs;
CREATE POLICY session_reauth_proofs_deny_direct ON public.session_reauth_proofs
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.usage_counters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS usage_counters_deny_direct ON public.usage_counters;
CREATE POLICY usage_counters_deny_direct ON public.usage_counters
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.webauthn_ceremonies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS webauthn_ceremonies_deny_direct ON public.webauthn_ceremonies;
CREATE POLICY webauthn_ceremonies_deny_direct ON public.webauthn_ceremonies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.webauthn_user_handles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS webauthn_user_handles_deny_direct ON public.webauthn_user_handles;
CREATE POLICY webauthn_user_handles_deny_direct ON public.webauthn_user_handles
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
