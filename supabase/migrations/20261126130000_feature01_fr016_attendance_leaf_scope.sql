-- FR-016 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): expand step 1 for the
-- legacy attendance tables (feature-01 migration order, step 1).
--
-- public.attendance, public.attendance_records and public.attendance_entries
-- carried tenant_id but not the school leaf, so no attendance read or write
-- could predicate the leaf it belongs to. This migration adds a nullable
-- organization_id to all three, backfills it deterministically from the
-- owning record's school and indexes the (tenant_id, organization_id) pair.
--
-- Backfill relations (each join also requires the SAME tenant on both sides,
-- so a legacy cross-tenant link never lends another tenant's school):
--   attendance_records.class_id    -> classes.organization_id (NOT NULL)
--   attendance_entries.attendance_record_id
--                                  -> attendance_records.organization_id
--                                     (after the records pass above)
--   attendance.class_id (nullable) -> classes.organization_id
--
-- Fail closed. A row stays NULL when its school is ambiguous, and NULL is never
-- read as a wildcard (leaf-scoped backend reads do not return it). Count rule
-- for the rows left NULL, per table, after this migration:
--   attendance_records: SELECT count(*) FROM public.attendance_records
--     WHERE organization_id IS NULL;  -- class missing or in another tenant
--   attendance_entries: SELECT count(*) FROM public.attendance_entries
--     WHERE organization_id IS NULL;  -- parent register unresolved, missing
--                                     -- or in another tenant
--   attendance:         SELECT count(*) FROM public.attendance
--     WHERE organization_id IS NULL;  -- class_id NULL, class missing or in
--                                     -- another tenant
-- The learner's CURRENT school is deliberately not used as a fallback: a
-- learner may have moved schools, so it is not the school of a past row.
--
-- The leaf must belong to the row's own tenant: composite
-- (organization_id, tenant_id) foreign keys to organizations(id, tenant_id),
-- the same shape as grades_organization_tenant_fk (20261123190000).
--
-- RLS: all three tables already have RLS enabled; it is re-asserted below and
-- no policy or grant changes. Backend Prisma runs as service_role and bypasses
-- RLS, so the backend tenant + leaf predicates are the isolation boundary.
--
-- ROLLBACK (manual):
--   DROP INDEX IF EXISTS public.idx_attendance_records_tenant_organization;
--   DROP INDEX IF EXISTS public.idx_attendance_entries_tenant_organization;
--   DROP INDEX IF EXISTS public.idx_attendance_tenant_organization;
--   ALTER TABLE public.attendance_records DROP CONSTRAINT IF EXISTS attendance_records_organization_tenant_fk;
--   ALTER TABLE public.attendance_entries DROP CONSTRAINT IF EXISTS attendance_entries_organization_tenant_fk;
--   ALTER TABLE public.attendance DROP CONSTRAINT IF EXISTS attendance_organization_tenant_fk;
--   ALTER TABLE public.attendance_records DROP COLUMN IF EXISTS organization_id;
--   ALTER TABLE public.attendance_entries DROP COLUMN IF EXISTS organization_id;
--   ALTER TABLE public.attendance DROP COLUMN IF EXISTS organization_id;
BEGIN;

ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.attendance_entries ADD COLUMN IF NOT EXISTS organization_id uuid;
ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS organization_id uuid;

UPDATE public.attendance_records r
   SET organization_id = c.organization_id
  FROM public.classes c
 WHERE r.organization_id IS NULL
   AND c.id = r.class_id
   AND c.tenant_id = r.tenant_id
   AND c.organization_id IS NOT NULL;

UPDATE public.attendance_entries e
   SET organization_id = r.organization_id
  FROM public.attendance_records r
 WHERE e.organization_id IS NULL
   AND r.id = e.attendance_record_id
   AND r.tenant_id = e.tenant_id
   AND r.organization_id IS NOT NULL;

UPDATE public.attendance a
   SET organization_id = c.organization_id
  FROM public.classes c
 WHERE a.organization_id IS NULL
   AND a.class_id IS NOT NULL
   AND c.id = a.class_id
   AND c.tenant_id = a.tenant_id
   AND c.organization_id IS NOT NULL;

ALTER TABLE public.attendance_records
  DROP CONSTRAINT IF EXISTS attendance_records_organization_tenant_fk;
ALTER TABLE public.attendance_records
  ADD CONSTRAINT attendance_records_organization_tenant_fk
  FOREIGN KEY (organization_id, tenant_id)
  REFERENCES public.organizations (id, tenant_id);

ALTER TABLE public.attendance_entries
  DROP CONSTRAINT IF EXISTS attendance_entries_organization_tenant_fk;
ALTER TABLE public.attendance_entries
  ADD CONSTRAINT attendance_entries_organization_tenant_fk
  FOREIGN KEY (organization_id, tenant_id)
  REFERENCES public.organizations (id, tenant_id);

ALTER TABLE public.attendance
  DROP CONSTRAINT IF EXISTS attendance_organization_tenant_fk;
ALTER TABLE public.attendance
  ADD CONSTRAINT attendance_organization_tenant_fk
  FOREIGN KEY (organization_id, tenant_id)
  REFERENCES public.organizations (id, tenant_id);

CREATE INDEX IF NOT EXISTS idx_attendance_records_tenant_organization
  ON public.attendance_records (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_attendance_entries_tenant_organization
  ON public.attendance_entries (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_attendance_tenant_organization
  ON public.attendance (tenant_id, organization_id);

ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

COMMIT;
