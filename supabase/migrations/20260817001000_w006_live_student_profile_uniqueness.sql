-- One live student identity per linked profile and tenant. Soft-deleted history
-- remains valid and profiles may still be absent for non-portal students.
CREATE UNIQUE INDEX IF NOT EXISTS uq_students_live_tenant_profile
  ON public.students (tenant_id, profile_id)
  WHERE deleted_at IS NULL AND profile_id IS NOT NULL;
