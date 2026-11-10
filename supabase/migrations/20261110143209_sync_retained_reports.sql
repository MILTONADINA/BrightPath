-- BP-OFFLINE-DOCUMENT-CUSTODY-001 (FR-005, BP-OFFLINE-DOCUMENT-CUSTODY-AC-001).
-- A retained report is an approved, offline-viewable snapshot. It carries the
-- as-of identity it was produced from, a server-defined expiry and an optional
-- revocation instant. Viewing it never renews read authority: the server answers
-- from this row, and the row is the only source of lock/purge state.
BEGIN;

CREATE TABLE IF NOT EXISTS public.sync_retained_reports (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  principal_id      uuid NOT NULL,
  report_kind       text NOT NULL CHECK (btrim(report_kind) <> '' AND char_length(report_kind) <= 80),
  as_of_identity    text NOT NULL CHECK (btrim(as_of_identity) <> '' AND char_length(as_of_identity) <= 200),
  as_of_observed_at timestamptz NOT NULL,
  expires_at        timestamptz NOT NULL,
  revoked_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sync_retained_reports_expiry_after_observation CHECK (expires_at > as_of_observed_at),
  CONSTRAINT sync_retained_reports_id_tenant_key UNIQUE (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_sync_retained_reports_principal
  ON public.sync_retained_reports (tenant_id, principal_id, organization_id);

ALTER TABLE public.sync_retained_reports ENABLE ROW LEVEL SECURITY;

-- Reads and writes go through NestJS (service_role bypasses RLS). Direct client
-- access is denied for non-bypass roles.
DROP POLICY IF EXISTS sync_retained_reports_deny_direct ON public.sync_retained_reports;
CREATE POLICY sync_retained_reports_deny_direct ON public.sync_retained_reports
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
