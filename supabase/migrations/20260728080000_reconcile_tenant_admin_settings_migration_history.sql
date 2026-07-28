-- Reconcile the second half of the former 20260611010000 version collision.
--
-- Supabase records only the numeric version, so an interrupted push could mark
-- file_records applied while never creating this table. Replaying the
-- idempotent DDL under a unique forward version both repairs that state and
-- gives future migration history one unambiguous file per version.

BEGIN;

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
