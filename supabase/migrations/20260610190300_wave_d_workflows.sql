-- Wave D — Workflows subsystem
-- ---------------------------------------------------------------------------
-- Backs the cross-surface "workflows" feature cluster: pre-tenant signup
-- resumption, report-card email delivery logging, and the communication
-- automation-workflow engine (workflows + their execution history).
--
-- Unblocks the following endpoints (all currently 404 / no backing table):
--   POST /auth/signup-intents/send-resume   (+ GET-by-token / GET-by-email)
--       -> signup_intents
--   POST /notifications/send-report-card    -> report_card_email_log
--   POST /communication/workflows/:id/toggle
--   DELETE /communication/workflows/:id
--   (+ list/create/update siblings)          -> automation_workflows,
--                                               workflow_executions
--
-- RLS mirrors the rest of the schema: tenant-scoped tables use
-- (tenant_id = get_user_tenant_id()) OR is_platform_admin() FOR ALL.
-- signup_intents is a PRE-TENANT public flow with no tenant_id, so it uses the
-- platform-admin + authenticated-read pattern (the backend resolves intents by
-- unique token/email before any tenant context exists). Fully idempotent.

-- ===========================================================================
-- 1. signup_intents — pre-tenant signup resumption (NO tenant_id)
-- ===========================================================================

CREATE TABLE IF NOT EXISTS public.signup_intents (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email       text NOT NULL UNIQUE,
  full_name   text NOT NULL,
  choice      text NOT NULL,
  token       text NOT NULL UNIQUE,
  status      text NOT NULL DEFAULT 'pending',
  expires_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.signup_intents ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='signup_intents_admin' AND polrelid='public.signup_intents'::regclass) THEN
    CREATE POLICY signup_intents_admin ON public.signup_intents
      FOR ALL
      USING (is_platform_admin())
      WITH CHECK (is_platform_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='signup_intents_read_auth' AND polrelid='public.signup_intents'::regclass) THEN
    CREATE POLICY signup_intents_read_auth ON public.signup_intents
      FOR SELECT
      USING (auth.uid() IS NOT NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_signup_intents_token      ON public.signup_intents(token);
CREATE INDEX IF NOT EXISTS idx_signup_intents_email      ON public.signup_intents(email);
CREATE INDEX IF NOT EXISTS idx_signup_intents_status     ON public.signup_intents(status);
CREATE INDEX IF NOT EXISTS idx_signup_intents_created_at ON public.signup_intents(created_at DESC);

-- ===========================================================================
-- 2. report_card_email_log — report-card email delivery log (tenant-scoped)
-- ===========================================================================

CREATE TABLE IF NOT EXISTS public.report_card_email_log (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id      uuid NOT NULL,
  term_id         uuid NOT NULL,
  recipient_email text NOT NULL,
  recipient_name  text NOT NULL,
  status          text NOT NULL DEFAULT 'queued',
  error           text,
  sent_by         uuid,
  sent_at         timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.report_card_email_log ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='report_card_email_log_tenant_iso' AND polrelid='public.report_card_email_log'::regclass) THEN
    CREATE POLICY report_card_email_log_tenant_iso ON public.report_card_email_log
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_report_card_email_log_tenant     ON public.report_card_email_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_report_card_email_log_student    ON public.report_card_email_log(student_id);
CREATE INDEX IF NOT EXISTS idx_report_card_email_log_term       ON public.report_card_email_log(term_id);
CREATE INDEX IF NOT EXISTS idx_report_card_email_log_sent_by    ON public.report_card_email_log(sent_by);
CREATE INDEX IF NOT EXISTS idx_report_card_email_log_status     ON public.report_card_email_log(status);
CREATE INDEX IF NOT EXISTS idx_report_card_email_log_created_at ON public.report_card_email_log(created_at DESC);
