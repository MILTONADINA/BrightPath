-- Feature 47 (BPB-ALUMNI-JOBS-COMMUNITY) durable dispatch scope lease.
-- Expand-only, reversible (DROP TABLE). Static RLS, deny-direct; Prisma service_role is the only writer.

CREATE TABLE IF NOT EXISTS public.alumni_dispatch_scope_leases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  holder_id uuid NOT NULL,
  leased_until timestamptz NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT a_dsp_lease_tenant_fk FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT a_dsp_lease_org_fk FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT a_dsp_lease_scope_key UNIQUE (tenant_id, organization_id)
);

-- Cross-tenant work discovery (DURABLE_JOB_DISCOVERY) reads QUEUED rows oldest first.
CREATE INDEX IF NOT EXISTS a_nl_dsp_i2_queued ON public.alumni_newsletter_dispatches (status, enqueued_at);

ALTER TABLE public.alumni_dispatch_scope_leases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_dispatch_scope_leases FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_dispatch_scope_leases_deny_direct ON public.alumni_dispatch_scope_leases;
CREATE POLICY alumni_dispatch_scope_leases_deny_direct ON public.alumni_dispatch_scope_leases
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
