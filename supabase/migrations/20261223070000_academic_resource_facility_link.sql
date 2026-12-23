-- BP-ACADEMIC-RESOURCE-VERSION-001 / FR-038: a resource version may name the facility
-- that timetable reservations already book, so that a change can report the future
-- bookings it invalidates.
-- Expand-only: one nullable column, one foreign key and two indexes. No existing row is
-- updated, moved or backfilled. Row security, the deny policy, grants and the
-- immutability guard (bp_academic_version_guard) are unchanged, so a published
-- version's facility cannot be edited.
-- The foreign key is tenant-scoped. The school of the facility is checked by the
-- writer: facilities.organization_id is nullable and may be reassigned.
-- Deleting a facility that a resource version names is refused.
-- Restore path: forward recovery. A new migration drops the foreign key
--   academic_resource_versions_facility_fk, the index
--   idx_academic_resource_versions_facility, the column
--   academic_resource_versions.facility_id (its values are lost; export them first) and
--   the index uq_facilities_tenant_id. Deploy a backend that no longer reads the column
--   before running it.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS uq_facilities_tenant_id
  ON public.facilities (tenant_id, id);

ALTER TABLE public.academic_resource_versions
  ADD COLUMN IF NOT EXISTS facility_id uuid;

ALTER TABLE public.academic_resource_versions
  ADD CONSTRAINT academic_resource_versions_facility_fk
  FOREIGN KEY (tenant_id, facility_id)
  REFERENCES public.facilities (tenant_id, id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_academic_resource_versions_facility
  ON public.academic_resource_versions (tenant_id, organization_id, facility_id);

COMMIT;
