-- Audit finding R6-04 (owner-applied guarded-zone, 2026-06-12)
--
-- R6-04: behavior_incidents is a sensitive academic/legal record. A single
-- ADMIN DELETE previously HARD-deleted the incident and cascade-wiped every
-- associated disciplinary_hearings / disciplinary_sanctions / discipline_actions
-- row (all declared onDelete: Cascade), irreversibly destroying the disciplinary
-- audit trail. Convert to soft delete like the other academic/medical models
-- (clinic_visits, enrollments, staff). Nullable column — no backfill needed;
-- reads filter "deleted_at IS NULL" (code sweep ships with this migration).
ALTER TABLE public.behavior_incidents
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_behavior_incidents_deleted_at
  ON public.behavior_incidents (deleted_at)
  WHERE deleted_at IS NOT NULL;
