-- features/feature-09 FR-029/FR-030: a bulk notice drafted by one person,
-- decided by another, with one test-transport receipt per recipient.
-- PROVISIONAL VERSION NUMBER: renamed at the final join.
CREATE TABLE IF NOT EXISTS public.bulk_notices (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  class_id        uuid NOT NULL,
  title           text NOT NULL CHECK (btrim(title) <> '' AND char_length(title) <= 120),
  body            text NOT NULL CHECK (btrim(body) <> '' AND char_length(body) <= 1000),
  requested_by    uuid NOT NULL,
  status          text NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'sent', 'rejected')),
  decided_by      uuid,
  decided_at      timestamptz,
  estimated_count integer NOT NULL CHECK (estimated_count >= 0),
  recipient_count integer NOT NULL DEFAULT 0 CHECK (recipient_count >= 0),
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bulk_notices_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT bulk_notices_class_fk FOREIGN KEY (tenant_id, organization_id, class_id)
    REFERENCES public.classes (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT bulk_notices_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT bulk_notices_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT bulk_notices_second_person_ck CHECK (decided_by IS DISTINCT FROM requested_by),
  CONSTRAINT bulk_notices_decision_ck CHECK (
    (status = 'pending') = (decided_by IS NULL)
    AND (decided_by IS NULL) = (decided_at IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_bulk_notices_school
  ON public.bulk_notices (tenant_id, organization_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.bulk_notice_recipients (
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  bulk_notice_id    uuid NOT NULL,
  recipient_user_id uuid NOT NULL,
  transport_ref     text NOT NULL CHECK (transport_ref ~ '^test:'),
  created_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bulk_notice_id, recipient_user_id),
  CONSTRAINT bulk_notice_recipients_notice_fk
    FOREIGN KEY (tenant_id, organization_id, bulk_notice_id)
    REFERENCES public.bulk_notices (tenant_id, organization_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_bulk_notice_recipients_school
  ON public.bulk_notice_recipients (tenant_id, organization_id, bulk_notice_id);

ALTER TABLE public.bulk_notices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bulk_notices_deny_direct ON public.bulk_notices;
CREATE POLICY bulk_notices_deny_direct ON public.bulk_notices
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.bulk_notices FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.bulk_notices TO service_role;

ALTER TABLE public.bulk_notice_recipients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS bulk_notice_recipients_deny_direct ON public.bulk_notice_recipients;
CREATE POLICY bulk_notice_recipients_deny_direct ON public.bulk_notice_recipients
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.bulk_notice_recipients FROM anon, authenticated;
GRANT SELECT, INSERT ON public.bulk_notice_recipients TO service_role;
