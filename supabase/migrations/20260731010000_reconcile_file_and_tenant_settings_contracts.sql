-- Forward-only repair for the R95 migration-history rename.
--
-- The historical file_records and tenant_admin_settings migrations were
-- renamed after they had already been applied.  Applied migration files are
-- immutable, so this migration deliberately does not rewrite either historic
-- file or the migration ledger.  It idempotently establishes both schema
-- contracts under a new version.  Reconciling an already-deployed Supabase
-- migration ledger remains an owner-gated deployment operation.

BEGIN;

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
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policy
    WHERE polname = 'file_records_tenant_iso'
      AND polrelid = 'public.file_records'::regclass
  ) THEN
    CREATE POLICY file_records_tenant_iso
      ON public.file_records
      FOR ALL
      USING (
        tenant_id = public.get_user_tenant_id()
        OR public.is_platform_admin()
      )
      WITH CHECK (
        tenant_id = public.get_user_tenant_id()
        OR public.is_platform_admin()
      );
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_file_records_tenant
  ON public.file_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_file_records_created_at
  ON public.file_records(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_file_records_entity
  ON public.file_records(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS public.tenant_admin_settings (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  key        text NOT NULL,
  value      jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenant_admin_settings_tenant_key_uniq UNIQUE (tenant_id, key)
);

ALTER TABLE public.tenant_admin_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policy
    WHERE polname = 'tenant_admin_settings_tenant_iso'
      AND polrelid = 'public.tenant_admin_settings'::regclass
  ) THEN
    CREATE POLICY tenant_admin_settings_tenant_iso
      ON public.tenant_admin_settings
      FOR ALL
      USING (
        tenant_id = public.get_user_tenant_id()
        OR public.is_platform_admin()
      )
      WITH CHECK (
        tenant_id = public.get_user_tenant_id()
        OR public.is_platform_admin()
      );
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS idx_tenant_admin_settings_tenant
  ON public.tenant_admin_settings(tenant_id);

COMMIT;
