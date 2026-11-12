-- BP-COMMS-REPORT-001 / BP-COMMS-REPORT-AC-001 (features/feature-09 FR-016).
-- A participant reports one message for an approved abuse or safeguarding purpose.
-- A report is a complaint, not a finding: it records status 'open' and nothing else.
-- It never changes the message, its priority, its visibility or its retention. The
-- reporter is bound to the report; one open report per (tenant, reporter, message)
-- is enforced by a partial unique index, so duplicates collapse onto one row.
-- Evidence minimum is a digest of the reported content and identifiers, not a copy
-- of the content. The reported party never reads the report or its reporter.
BEGIN;

CREATE TABLE IF NOT EXISTS public.comm_message_reports (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  conversation_id   uuid NOT NULL,
  message_id        uuid NOT NULL,
  reporter_id       uuid NOT NULL,
  purpose           text NOT NULL CHECK (purpose IN ('abuse', 'safeguarding')),
  reason_code       text NOT NULL CHECK (reason_code IN (
                      'harassment', 'threat', 'sexual_content', 'safeguarding_concern', 'other')),
  status            text NOT NULL DEFAULT 'open' CHECK (status IN ('open')),
  evidence_digest   text NOT NULL CHECK (char_length(evidence_digest) = 64),
  intent_id         uuid NOT NULL,
  request_digest    text NOT NULL CHECK (char_length(request_digest) = 64),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_message_reports_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS comm_message_reports_open_per_reporter_idx
  ON public.comm_message_reports (tenant_id, reporter_id, message_id)
  WHERE status = 'open';

CREATE INDEX IF NOT EXISTS comm_message_reports_reporter_idx
  ON public.comm_message_reports (tenant_id, reporter_id, created_at DESC);

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant and reporter scope.
ALTER TABLE public.comm_message_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_message_reports_deny_direct ON public.comm_message_reports;
CREATE POLICY comm_message_reports_deny_direct ON public.comm_message_reports
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
