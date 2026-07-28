-- file_records — persistent, tenant-scoped registry for uploaded file metadata.
-- The Files API previously kept this in an in-memory Map on the serverless
-- backend, so a POST /files/confirm-upload id 404'd on the next invocation.
-- This table persists the metadata across invocations. Tenant-scoped with the
-- same RLS pattern as the rest of the schema (get_user_tenant_id() OR
-- is_platform_admin(), FOR ALL). tenant_id is resolved from the JWT, never
-- trusted from the client.

CREATE TABLE IF NOT EXISTS public.file_records (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  path        text NOT NULL,
  file_name   text NOT NULL,
  mime_type   text NOT NULL DEFAULT 'application/octet-stream',
  size_bytes  bigint NOT NULL DEFAULT 0,
  category    text,
  url         text,
  entity_type text,
  entity_id   uuid,
  uploaded_by uuid,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.file_records ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='file_records_tenant_iso' AND polrelid='public.file_records'::regclass) THEN
    CREATE POLICY file_records_tenant_iso ON public.file_records
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_file_records_tenant     ON public.file_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_file_records_created_at ON public.file_records(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_file_records_entity     ON public.file_records(entity_type, entity_id);
