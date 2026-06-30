-- Integration-credentials persistence fixes for the store/get edge functions.
--
-- The store-integration-credentials edge function upserts one credential row per
-- tenant for each gateway. For the upsert's onConflict('tenant_id') to dedupe
-- (instead of inserting a new row on every save), the target table needs a UNIQUE
-- constraint on tenant_id. mpesa_settings already has one
-- (mpesa_settings_tenant_id_key); sms_settings and whatsapp_settings did not, so
-- repeated saves would have created duplicate rows and the get function's
-- maybeSingle() read-back would then error. This migration adds those unique
-- indexes and creates the previously-missing email_settings table (the email
-- branch wrote to a table that existed in NO migration, so every email-credential
-- save 500'd).
--
-- All tenant-scoped with the standard RLS pattern (get_user_tenant_id() OR
-- is_platform_admin(), FOR ALL). tenant_id is resolved from the JWT in the edge
-- function, never trusted from the client body.

-- 1. One settings row per tenant for SMS / WhatsApp (enables upsert onConflict).
--    De-dupe any pre-existing duplicates first (keep the most recent), so the
--    unique index can be created on existing data.
DELETE FROM public.sms_settings a
USING public.sms_settings b
WHERE a.tenant_id = b.tenant_id
  AND a.created_at < b.created_at;

CREATE UNIQUE INDEX IF NOT EXISTS sms_settings_tenant_id_key
  ON public.sms_settings(tenant_id);

DELETE FROM public.whatsapp_settings a
USING public.whatsapp_settings b
WHERE a.tenant_id = b.tenant_id
  AND a.created_at < b.created_at;

CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_settings_tenant_id_key
  ON public.whatsapp_settings(tenant_id);

-- 2. email_settings — previously referenced by the edge functions but never
--    created. Mirrors the column shape the store/get functions read & write.
CREATE TABLE IF NOT EXISTS public.email_settings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  smtp_host     text,
  smtp_port     integer,
  smtp_username text,
  smtp_password text,
  from_email    text,
  from_name     text,
  use_tls       boolean DEFAULT true,
  is_active     boolean DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS email_settings_tenant_id_key
  ON public.email_settings(tenant_id);

ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='email_settings_tenant_iso' AND polrelid='public.email_settings'::regclass) THEN
    CREATE POLICY email_settings_tenant_iso ON public.email_settings
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;
