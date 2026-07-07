-- Partial unique index: at most one ACTIVE enrollment per (tenant, student,
-- subject). auto-enroll-core (billing-subject-enrollment.service) does a
-- read-then-createMany with no atomic guard, so two concurrent submits
-- (double-click hitting separate serverless instances) both see an empty
-- "already" set and both insert — duplicating active enrollments and inflating
-- subject/billing rollups. This DB-level constraint is the load-bearing fix;
-- the service's createMany({ skipDuplicates: true }) turns a lost race into a
-- no-op via ON CONFLICT DO NOTHING.
--
-- Partial (WHERE not withdrawn/deleted) so a withdrawn or soft-deleted row can
-- later be re-enrolled without colliding with its historical rows.

CREATE UNIQUE INDEX IF NOT EXISTS uq_student_subject_enrollments_active
  ON public.student_subject_enrollments (tenant_id, student_id, subject_code)
  WHERE withdrawn_at IS NULL AND deleted_at IS NULL;
