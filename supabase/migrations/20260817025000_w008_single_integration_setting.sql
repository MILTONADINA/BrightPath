-- One authoritative Email row and one authoritative SSO row per tenant.
-- Keep the most recently changed legacy row deterministically.
WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY tenant_id, integration_type
           ORDER BY updated_at DESC NULLS LAST,
                    created_at DESC NULLS LAST,
                    id DESC
         ) AS position
    FROM public.integration_settings
)
DELETE FROM public.integration_settings AS setting
 USING ranked
 WHERE setting.id = ranked.id
   AND ranked.position > 1;

ALTER TABLE public.integration_settings
  DROP CONSTRAINT IF EXISTS integration_settings_tenant_id_integration_type_provider_key;

ALTER TABLE public.integration_settings
  ADD CONSTRAINT integration_settings_tenant_id_integration_type_key
  UNIQUE (tenant_id, integration_type);
