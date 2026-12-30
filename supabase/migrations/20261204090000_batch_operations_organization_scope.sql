-- SEC-012 / AZ-011: bulk-enrolment batch runs carry the school they belong to.
--
-- Why. batch_operations had tenant_id only, so GET/POST enrollments/batch-operations could not predicate on a
-- school: an admin of school A listed (error_details can name learners) and cancelled the runs of school B of the
-- same tenant. The backend (Prisma, service_role) bypasses RLS, so the column must exist for the service to filter.
--
-- What changes. One nullable column organization_id (FK organizations.id). It stays nullable because rows that
-- already exist may have no derivable school; the service treats NULL as "visible to a tenant-wide principal only"
-- (never to a school-scoped one). RLS stays enabled with the existing batch_operations_tenant_iso policy.
--
-- Backfill rule for existing rows: organization_id = the school of the user who started the run
-- (profiles.organization_id of started_by), only when that profile is in the same tenant and the organization
-- belongs to that tenant. Every other row (no started_by, no profile school, cross-tenant mismatch) stays NULL.
--
-- Restore path: forward recovery only: ALTER TABLE public.batch_operations DROP COLUMN organization_id in a new
-- migration (the backend then fails closed for school-scoped callers).

ALTER TABLE public.batch_operations
  ADD COLUMN IF NOT EXISTS organization_id uuid
  REFERENCES public.organizations(id);

UPDATE public.batch_operations b
   SET organization_id = p.organization_id
  FROM public.profiles p
  JOIN public.organizations o ON o.id = p.organization_id
 WHERE b.organization_id IS NULL
   AND b.started_by IS NOT NULL
   AND p.id = b.started_by
   AND p.tenant_id = b.tenant_id
   AND o.tenant_id = b.tenant_id;

CREATE INDEX IF NOT EXISTS batch_operations_tenant_org_idx
  ON public.batch_operations (tenant_id, organization_id);

ALTER TABLE public.batch_operations ENABLE ROW LEVEL SECURITY;
