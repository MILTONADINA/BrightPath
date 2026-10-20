-- POST /data/import/log idempotency (fx-admin review finding 8).
--
-- The server-derived import outcome is one audit row per (tenant, import job).
-- Without a database constraint a retry or double-click inserted a duplicate
-- and GET /admin/import-history listed both. The application catches the
-- resulting unique violation (23505 / Prisma P2002) and returns the row already
-- recorded.
--
-- Partial: only import outcome rows (resource_type = 'import' and an
-- 'import_*' action) are constrained; every other audit_logs row is untouched.
-- IF NOT EXISTS makes a re-run a no-op. No table is created, so there is
-- nothing to enable RLS on. Existing rows: the producer stored these rows under
-- 'client.reported' before the INV-CONTRACT-035 fix, so no 'import_*' duplicate
-- is expected; if one exists this statement fails loudly and must be resolved by
-- the owner (audit rows are never deleted by a migration).

CREATE UNIQUE INDEX IF NOT EXISTS uq_audit_logs_import_job
  ON public.audit_logs (tenant_id, resource_id)
  WHERE resource_type = 'import'
    AND action LIKE 'import\_%'
    AND resource_id IS NOT NULL;
