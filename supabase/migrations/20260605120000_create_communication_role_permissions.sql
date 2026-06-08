-- Per-(role, channel) communication permissions for the Communication Settings
-- dialog's "Role Permissions" matrix. The existing communication_permissions
-- table is per-USER with granular can_send_to_* flags — it cannot represent the
-- "role X can_send/can_broadcast on channel Y" model the portal configures, so
-- this is a distinct table. Tenant-scoped with the standard RLS pattern.

CREATE TABLE IF NOT EXISTS public.communication_role_permissions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  role              varchar(50) NOT NULL,
  channel           varchar(30) NOT NULL DEFAULT 'email',
  can_send          boolean NOT NULL DEFAULT false,
  can_broadcast     boolean NOT NULL DEFAULT false,
  requires_approval boolean NOT NULL DEFAULT false,
  daily_limit       integer,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT communication_role_permissions_unique UNIQUE (tenant_id, role, channel)
);

ALTER TABLE public.communication_role_permissions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy
    WHERE polname='communication_role_permissions_tenant_iso'
      AND polrelid='public.communication_role_permissions'::regclass
  ) THEN
    CREATE POLICY communication_role_permissions_tenant_iso
      ON public.communication_role_permissions
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_comm_role_perms_tenant ON public.communication_role_permissions(tenant_id);
