-- Feature 69 (US-69.1, FR-001, FR-012): bind every legacy offline pack download
-- to the LMS offline lease it was served under, its ADR-006 leaf school and a
-- body intent_id (idempotent effect). offline_pack_downloads is not Prisma
-- modeled (raw SQL in backend/src/offline/offline-lms-gate.helper.ts), so no
-- Prisma model change accompanies this migration. Legacy rows keep NULLs.
-- RLS is already enabled on this table (20260419200000); it is re-stated
-- statically here. No DO/EXECUTE loops.

ALTER TABLE public.offline_pack_downloads
  ADD COLUMN IF NOT EXISTS organization_id uuid,
  ADD COLUMN IF NOT EXISTS lease_id uuid,
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS request_digest varchar(64);

-- A lease-bound row carries its full binding; a legacy row carries none.
ALTER TABLE public.offline_pack_downloads
  DROP CONSTRAINT IF EXISTS offline_pack_downloads_lease_binding_chk;
ALTER TABLE public.offline_pack_downloads
  ADD CONSTRAINT offline_pack_downloads_lease_binding_chk CHECK (
    (intent_id IS NULL AND request_digest IS NULL)
    OR (intent_id IS NOT NULL AND request_digest IS NOT NULL
        AND organization_id IS NOT NULL AND lease_id IS NOT NULL)
  );

-- One logical effect per intent within a tenant (replay returns the first).
CREATE UNIQUE INDEX IF NOT EXISTS uq_offline_pack_downloads_intent
  ON public.offline_pack_downloads (tenant_id, intent_id)
  WHERE intent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_offline_pack_downloads_lease
  ON public.offline_pack_downloads (tenant_id, organization_id, lease_id)
  WHERE lease_id IS NOT NULL;

ALTER TABLE public.offline_pack_downloads ENABLE ROW LEVEL SECURITY;
