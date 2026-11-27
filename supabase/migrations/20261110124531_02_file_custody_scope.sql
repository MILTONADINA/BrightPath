-- Feature 26 FR-012 / FR-010 / FR-014 (BP-FILE-TRANSFER-001,
-- BP-FILE-REVOCATION-BOUNDARY-001): school scope and custody state for the
-- file reservation and file object tables.
--
-- * file_upload_intents.organization_id: the ADR-006 leaf school the
--   server-issued reservation was made for. NULL is tenant-wide CONTENT (an
--   avatar or a tenant document), never a wildcard for authority; the backend
--   reads it through scopeCoversRecordOrganization.
-- * file_records.organization_id: inherited from the consumed reservation at
--   confirm time, never supplied by the client.
-- * file_records.custody_state: the FR-014 state machine. Confirmation writes
--   QUARANTINED; only USABLE/ATTACHED may stream through the NestJS proxy.
--   Legacy rows stay NULL (unknown), which the proxy treats as not servable.
--
-- Expand-only and reversible: dropping the three columns restores the prior
-- shape. RLS stays enabled on both tables (already enabled; restated
-- statically, no dynamic loop) and direct client roles hold no grant.

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

ALTER TABLE public.file_upload_intents
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.file_upload_intents
  ADD CONSTRAINT file_upload_intents_tenant_org_fkey
  FOREIGN KEY (tenant_id, organization_id)
  REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT;

ALTER TABLE public.file_records
  ADD COLUMN IF NOT EXISTS organization_id uuid,
  ADD COLUMN IF NOT EXISTS custody_state text;

ALTER TABLE public.file_records
  ADD CONSTRAINT file_records_tenant_org_fkey
  FOREIGN KEY (tenant_id, organization_id)
  REFERENCES public.organizations (tenant_id, id) ON DELETE RESTRICT;

ALTER TABLE public.file_records
  ADD CONSTRAINT file_records_custody_state_chk
  CHECK (
    custody_state IS NULL OR custody_state IN (
      'CONFIRMED', 'QUARANTINED', 'USABLE', 'ATTACHED',
      'REJECTED', 'CLEANUP', 'PURGED'
    )
  );

CREATE INDEX IF NOT EXISTS idx_file_upload_intents_tenant_org
  ON public.file_upload_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS idx_file_records_tenant_org
  ON public.file_records (tenant_id, organization_id);

ALTER TABLE public.file_upload_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_records ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.file_upload_intents FROM anon, authenticated;

DROP POLICY IF EXISTS file_upload_intents_deny_direct ON public.file_upload_intents;
CREATE POLICY file_upload_intents_deny_direct ON public.file_upload_intents
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

COMMIT;
