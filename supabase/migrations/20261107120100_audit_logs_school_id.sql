-- Audit search (BP-AUDIT-SEARCH-001): record the school an audit fact belongs to.
--
-- school_id is nullable. Rows written before this migration, and writers that
-- do not know a school scope, stay NULL. A school administrator's search matches
-- school_id = caller school only, so NULL rows are never visible to a school
-- administrator. No foreign key is added: an audit fact must not be cascaded or
-- nulled by a school deletion, and must not block one either.
--
-- RLS on public.audit_logs is already enabled (20260207000009); adding a column
-- does not change that policy set.

ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS school_id uuid;

CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_school_created
  ON public.audit_logs (tenant_id, school_id, created_at DESC);
