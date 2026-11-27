-- BP-OFFLINE-PRELOAD-001 (US-57.1, FR-003): server-issued authorization lease
-- for one preload partition = principal + tenant + school leaf + dataset.
-- Every instant is the server clock: a device restart or a stale wall clock
-- can never prolong a lease. A lease is monotonic: renewal never shortens it,
-- and a revoked or expired lease is terminal (never renewed). Revocation is a
-- server event (relationship change, scope revocation) recorded with a reason.
-- The lease duration is an undecided profile value (open question 2, LB-33):
-- while it is unset the backend issues no lease at all.
-- Principal, tenant and school come from the verified session, never a body.
-- Reads and writes go through NestJS (service_role bypasses RLS).
BEGIN;

CREATE TABLE IF NOT EXISTS public.sync_authorization_leases (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL,
  principal_id          uuid NOT NULL,
  dataset_id            text NOT NULL CHECK (dataset_id ~ '^[a-z][a-z0-9_]{0,63}$'),
  partition_key         text NOT NULL CHECK (partition_key ~ '^[0-9a-f]{64}$'),
  relationship_version  text NOT NULL CHECK (char_length(relationship_version) BETWEEN 1 AND 1000),
  issued_at             timestamptz NOT NULL DEFAULT now(),
  expires_at            timestamptz NOT NULL,
  revoked_at            timestamptz,
  revocation_reason     text CHECK (revocation_reason IN
    ('SCOPE_REVOKED', 'SCOPE_NARROWED', 'RELATIONSHIP_CHANGED')),
  expiry_recorded_at    timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sync_authorization_leases_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT sync_authorization_leases_school_fkey
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT sync_authorization_leases_expiry_after_issue CHECK (expires_at > issued_at),
  CONSTRAINT sync_authorization_leases_revocation_pair CHECK (
    (revoked_at IS NULL AND revocation_reason IS NULL)
    OR (revoked_at IS NOT NULL AND revocation_reason IS NOT NULL))
);

-- At most one live (neither revoked nor recorded-expired) lease per partition.
CREATE UNIQUE INDEX IF NOT EXISTS uq_sync_authorization_leases_live_partition
  ON public.sync_authorization_leases (tenant_id, partition_key)
  WHERE revoked_at IS NULL AND expiry_recorded_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_sync_authorization_leases_principal
  ON public.sync_authorization_leases (tenant_id, organization_id, principal_id, dataset_id, issued_at DESC);

ALTER TABLE public.sync_authorization_leases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sync_authorization_leases_deny_direct ON public.sync_authorization_leases;
CREATE POLICY sync_authorization_leases_deny_direct ON public.sync_authorization_leases
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
