-- One import outcome = one audit_logs row per completed bulk-import job.
--
-- Producer: AuditService.recordImportOutcome (resource_type = 'import',
-- resource_id = job_queue.id, both UUID). Reader: loadImportHistoryPage.
-- The job id fixes the import type, so (tenant_id, resource_id) is the key.
--
-- Why a partial index rather than a plain UNIQUE constraint: rows written by
-- the earlier slice-1 writer may already hold duplicates for the same job
-- (retried outcomes). A plain unique index would fail on those databases, and
-- deleting audit rows to make it fit would destroy audit evidence. The
-- predicate therefore excludes rows created before this migration's cutoff.
-- Legacy rows are left untouched and never block the migration. Post-cutoff
-- duplicates still fail the CREATE, which is the intended fail-closed outcome.
-- Known residual: a retry after this migration of a job whose only outcome row
-- is pre-cutoff still writes a second row. Closing that needs a reviewed
-- dedupe of the legacy rows, which is out of scope here.

CREATE UNIQUE INDEX IF NOT EXISTS idx_audit_logs_import_outcome_key
  ON public.audit_logs (tenant_id, resource_id)
  WHERE resource_type = 'import'
    AND resource_id IS NOT NULL
    AND created_at >= TIMESTAMPTZ '2026-11-06 12:00:00+00';
