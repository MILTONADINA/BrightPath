-- Feature 78 (BPB-SECURITY-AUDIT) round migration: FR-008 scheduled-pass
-- lease and FR-010 platform-scope disclosure receipts.
--
-- Part 1 (FR-008): single-holder lease for the scheduled audit integrity pass
-- (GET /api/v1/internal/cron/audit-integrity). Concurrent cron invocations or
-- instances must not double-run sealing/checkpoint/verify.
--
-- Closed catalogue class (proposed): CONTROL_PLANE_JOB_LEASE. The table carries
-- no tenant data and no tenant_id: one row per platform job key, the key set is
-- closed by a CHECK, scope is server-derived (the job, never a caller) and only
-- the backend service_role touches it. Independent review of this class is
-- required before apply (CLAUDE.md rule 5); recorded as an open question.
--
-- Part 2 (FR-010): a cross-tenant platform audit read has no single tenant, so
-- its receipt is stored with tenant_id NULL and disclosure_scope = 'PLATFORM'.
-- Tenant receipts keep tenant_id NOT NULL via the scope CHECK. The composite
-- snapshot/grant FKs (MATCH SIMPLE) are skipped for a NULL tenant, so a
-- PLATFORM receipt carries neither a snapshot nor a grant (CHECK below). RLS is
-- already enabled on this table with deny-direct policies by
-- 20261110181838_78_security_audit_evidence.sql; it is re-asserted statically
-- here and no permissive policy is added.
--
-- Down (reversible, before any PLATFORM receipt exists):
--   DROP TABLE IF EXISTS public.audit_integrity_leases;
--   DROP INDEX IF EXISTS public.idx_audit_disclosure_receipts_scope_kind;
--   ALTER TABLE public.audit_disclosure_receipts DROP CONSTRAINT IF EXISTS audit_disclosure_receipts_scope_check;
--   ALTER TABLE public.audit_disclosure_receipts ALTER COLUMN tenant_id SET NOT NULL;
--   ALTER TABLE public.audit_disclosure_receipts DROP COLUMN IF EXISTS disclosure_scope;
BEGIN;

-- ------------------------------------------------- audit_integrity_leases
CREATE TABLE IF NOT EXISTS public.audit_integrity_leases (
  lease_key   text PRIMARY KEY CHECK (lease_key IN ('audit-integrity')),
  holder      text NOT NULL CHECK (btrim(holder) <> '' AND length(holder) <= 64),
  acquired_at timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  CONSTRAINT audit_integrity_leases_window_check CHECK (expires_at >= acquired_at)
);

ALTER TABLE public.audit_integrity_leases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_integrity_leases_deny_direct ON public.audit_integrity_leases;
CREATE POLICY audit_integrity_leases_deny_direct ON public.audit_integrity_leases
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.audit_integrity_leases FROM anon, authenticated;

-- ---------------------------------------------- audit_disclosure_receipts
ALTER TABLE public.audit_disclosure_receipts
  ADD COLUMN IF NOT EXISTS disclosure_scope text NOT NULL DEFAULT 'TENANT';

ALTER TABLE public.audit_disclosure_receipts
  ALTER COLUMN tenant_id DROP NOT NULL;

ALTER TABLE public.audit_disclosure_receipts
  DROP CONSTRAINT IF EXISTS audit_disclosure_receipts_scope_check;
ALTER TABLE public.audit_disclosure_receipts
  ADD CONSTRAINT audit_disclosure_receipts_scope_check CHECK (
    (disclosure_scope = 'TENANT' AND tenant_id IS NOT NULL)
    OR (
      disclosure_scope = 'PLATFORM'
      AND tenant_id IS NULL
      AND organization_id IS NULL
      AND snapshot_id IS NULL
      AND grant_id IS NULL
      AND actor_kind = 'SUPPORT'
      AND kind IN ('READ', 'DENIED')
    )
  );

CREATE INDEX IF NOT EXISTS idx_audit_disclosure_receipts_scope_kind
  ON public.audit_disclosure_receipts (disclosure_scope, kind, granted_at DESC);

ALTER TABLE public.audit_disclosure_receipts ENABLE ROW LEVEL SECURITY;

COMMIT;
