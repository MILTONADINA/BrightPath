-- Feature 76 migration step 2 (BP-BLUEPRINT-0462-001) — contract half.
--
-- Spec line 218: webhook_signing_keys is the only place a signing secret may
-- live (secret_encrypted, no plaintext column). Spec line 274 step (2):
-- move stored `secret` values out of the settings JSON (expand), backfill,
-- then contract. The expand and backfill halves are the additive tables
-- (20261110124433_76_provider_webhook_delivery.sql) and the tenant-scoped
-- backend relocation (backend/src/queues/webhook-secret-migration.service.ts,
-- run per tenant through backend/src/cli/relocate-webhook-secrets.ts).
--
-- This file is the CONTRACT: it moves no data and decrypts nothing. It refuses
-- any write that would put a plaintext `secret` key back into a settings JSON
-- document that holds webhook configuration. Reading is untouched, so rows
-- written before this contract stay readable until the operator runs the
-- backfill; after that a write cannot reintroduce plaintext.

CREATE OR REPLACE FUNCTION public.brightpath_json_has_key(p_value jsonb, p_key text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $fn$
  SELECT CASE jsonb_typeof(p_value)
    WHEN 'object' THEN
      EXISTS (
        SELECT 1 FROM jsonb_object_keys(p_value) AS k(name) WHERE k.name = p_key
      )
      OR EXISTS (
        SELECT 1 FROM jsonb_each(p_value) AS e(name, value)
        WHERE public.brightpath_json_has_key(e.value, p_key)
      )
    WHEN 'array' THEN
      EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_value) AS a(value)
        WHERE public.brightpath_json_has_key(a.value, p_key)
      )
    ELSE false
  END;
$fn$;

REVOKE ALL ON FUNCTION public.brightpath_json_has_key(jsonb, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.enforce_webhook_settings_no_plaintext_secret()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $fn$
DECLARE
  payload jsonb;
  is_webhook_settings boolean;
BEGIN
  IF TG_TABLE_NAME = 'tenant_admin_settings' THEN
    is_webhook_settings := NEW.key = 'webhooks';
    payload := NEW.value;
  ELSIF TG_TABLE_NAME = 'system_settings' THEN
    is_webhook_settings := NEW.key = 'webhooks' AND NEW.category = 'platform_json';
    payload := NEW.value;
  ELSIF TG_TABLE_NAME = 'tenant_settings' THEN
    is_webhook_settings := NEW.setting_category = 'webhooks';
    payload := NEW.settings;
  ELSE
    RETURN NEW;
  END IF;
  IF is_webhook_settings AND payload IS NOT NULL
     AND public.brightpath_json_has_key(payload, 'secret') THEN
    RAISE EXCEPTION
      'webhook settings must not store a plaintext secret; write the encrypted webhook_signing_keys row instead'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$fn$;

REVOKE ALL ON FUNCTION public.enforce_webhook_settings_no_plaintext_secret() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tenant_admin_settings_no_plaintext_webhook_secret
  ON public.tenant_admin_settings;
CREATE TRIGGER tenant_admin_settings_no_plaintext_webhook_secret
  BEFORE INSERT OR UPDATE ON public.tenant_admin_settings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_webhook_settings_no_plaintext_secret();

DROP TRIGGER IF EXISTS system_settings_no_plaintext_webhook_secret
  ON public.system_settings;
CREATE TRIGGER system_settings_no_plaintext_webhook_secret
  BEFORE INSERT OR UPDATE ON public.system_settings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_webhook_settings_no_plaintext_secret();

DROP TRIGGER IF EXISTS tenant_settings_no_plaintext_webhook_secret
  ON public.tenant_settings;
CREATE TRIGGER tenant_settings_no_plaintext_webhook_secret
  BEFORE INSERT OR UPDATE ON public.tenant_settings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_webhook_settings_no_plaintext_secret();
