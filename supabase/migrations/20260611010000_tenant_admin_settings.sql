-- tenant_admin_settings: durable tenant-scoped key/value JSON store backing the
-- platform-admin "settings" pages (Backup history, Integration status,
-- License/Contract records). Named distinctly from the pre-existing GLOBAL
-- public.platform_settings (id/key/value/description/category/is_sensitive, no
-- tenant_id) to avoid colliding with it. One row per (tenant_id, key); value
-- holds arbitrary JSON. Standard RLS (get_user_tenant_id() OR is_platform_admin()).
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
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='tenant_admin_settings_tenant_iso' AND polrelid='public.tenant_admin_settings'::regclass) THEN
    CREATE POLICY tenant_admin_settings_tenant_iso ON public.tenant_admin_settings FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_tenant_admin_settings_tenant ON public.tenant_admin_settings(tenant_id);
