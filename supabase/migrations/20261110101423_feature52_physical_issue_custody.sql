-- Feature 52 (BPB-API-COHORT-EXPORT) FR-016: physical issue custody receipt.
--
-- A physical issue, when a release profile enables it, retains the recipient
-- and a custody receipt. FIRST_SCHOOL_PORTAL_V1 enables no physical issue, so
-- no route writes this table in V1. Tenant- and leaf-scoped (tenant_id plus
-- organization_id); the child row references its export through the composite
-- (id, tenant_id, organization_id) key so it can never point into another
-- tenant or leaf. RLS is enabled with a deny-direct policy for client roles and
-- the receipt is append-only.

CREATE TABLE IF NOT EXISTS public.export_physical_issues (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  export_id       uuid NOT NULL,
  recipient_id    uuid NOT NULL,
  issued_by       uuid NOT NULL,
  custody         text NOT NULL DEFAULT 'HANDED_OVER' CHECK (custody = 'HANDED_OVER'),
  issued_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT export_physical_issues_job_fk FOREIGN KEY (export_id, tenant_id, organization_id)
    REFERENCES public.export_jobs (id, tenant_id, organization_id) ON DELETE CASCADE,
  CONSTRAINT export_physical_issues_once UNIQUE (export_id, recipient_id)
);

CREATE OR REPLACE FUNCTION public.export_physical_issues_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'physical issue custody receipts are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS export_physical_issues_no_change ON public.export_physical_issues;
CREATE TRIGGER export_physical_issues_no_change
  BEFORE UPDATE OR DELETE ON public.export_physical_issues
  FOR EACH ROW EXECUTE FUNCTION public.export_physical_issues_append_only();

ALTER TABLE public.export_physical_issues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS export_physical_issues_deny_direct ON public.export_physical_issues;
CREATE POLICY export_physical_issues_deny_direct ON public.export_physical_issues
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.export_physical_issues FROM anon, authenticated;
REVOKE UPDATE, DELETE ON public.export_physical_issues FROM PUBLIC;
