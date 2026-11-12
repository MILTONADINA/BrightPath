-- Feature 25 (BPA-NATIVE-OFFLINE-JOURNEYS, BP-ERROR-CONTRACT-001 FR-009):
-- durable offline intent receipt. One intent_id binds catalogue operation,
-- owner principal, tenant, ADR-006 leaf school and request digest to a
-- server-issued reconciliation id and effect id set, so a retry after a lost
-- response reads status by intent instead of minting a new request key.
-- Backend-only (service_role); RLS on with an explicit deny to client roles.
BEGIN;

-- Composite same-scope identity key the foreign key below references
-- (also created by 20261020000100_bpa_transport.sql; idempotent here).
CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

CREATE TABLE IF NOT EXISTS public.native_offline_intent_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants (id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  owner_user_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  catalogue_operation_id varchar(120) NOT NULL
    CHECK (catalogue_operation_id ~ '^[a-z][a-z0-9_.-]*$'),
  request_digest char(64) NOT NULL CHECK (request_digest ~ '^[a-f0-9]{64}$'),
  reconciliation_id uuid NOT NULL,
  state varchar(20) NOT NULL
    CHECK (state IN ('received', 'committed', 'indeterminate', 'failed')),
  effect_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT native_offline_intent_receipts_tenant_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT native_offline_intent_receipts_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_native_offline_intent_receipts_scope
  ON public.native_offline_intent_receipts (tenant_id, organization_id, owner_user_id);

REVOKE ALL ON public.native_offline_intent_receipts FROM anon, authenticated;

ALTER TABLE public.native_offline_intent_receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS native_offline_intent_receipts_deny_direct ON public.native_offline_intent_receipts;
CREATE POLICY native_offline_intent_receipts_deny_direct ON public.native_offline_intent_receipts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
