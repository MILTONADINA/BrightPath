-- Feature 52 (BPB-API-COHORT-EXPORT) FR-017: retained encrypted offline report.
--
-- A retained report exists only where a release profile approves retention.
-- FIRST_SCHOOL_PORTAL_V1 approves none, so no route writes this table in V1.
-- The row carries the as-of identity and the expiry the offline copy locks or
-- purges on; it never renews read authority. Tenant- and leaf-scoped, child of
-- export_jobs through the composite (id, tenant_id, organization_id) key, RLS
-- enabled with a deny-direct policy for client roles.

CREATE TABLE IF NOT EXISTS public.export_retained_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  export_id       uuid NOT NULL,
  as_of           timestamptz NOT NULL,
  expires_at      timestamptz NOT NULL,
  revoked_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT export_retained_reports_job_fk FOREIGN KEY (export_id, tenant_id, organization_id)
    REFERENCES public.export_jobs (id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT export_retained_reports_once UNIQUE (export_id),
  CONSTRAINT export_retained_reports_expiry_after_as_of CHECK (expires_at > as_of)
);

ALTER TABLE public.export_retained_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS export_retained_reports_deny_direct ON public.export_retained_reports;
CREATE POLICY export_retained_reports_deny_direct ON public.export_retained_reports
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.export_retained_reports FROM anon, authenticated;
