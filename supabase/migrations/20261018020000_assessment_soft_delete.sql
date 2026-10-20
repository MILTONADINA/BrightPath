-- Recovery (forward-only): once tombstones exist, preserve this column and
-- restore a deleted assessment by clearing its tombstone:
-- UPDATE public.assessments SET deleted_at = NULL WHERE id = '<assessment-id>';
-- Do not drop the column after tombstones exist; doing so makes deleted rows live.
ALTER TABLE public.assessments
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz(6);

-- Partial index matching the live-row filter `tenant_id = $1 AND deleted_at IS NULL`.
-- Prisma cannot express partial indexes, so schema.prisma intentionally omits it.
CREATE INDEX IF NOT EXISTS idx_assessments_live_tenant
  ON public.assessments (tenant_id)
  WHERE deleted_at IS NULL;
