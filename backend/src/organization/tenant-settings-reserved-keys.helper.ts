/**
 * SEC-F6: top-level `tenants.settings` keys that the platform interprets and
 * that each have their own validated, authorized writer. The free-form
 * localization merge (PATCH /settings/tenants) must never create or replace
 * them, or it would bypass that writer's checks:
 *
 * - `whatsapp` — legacy WhatsApp routing claim (`phone_number_id`) consulted by
 *   the routing-key uniqueness gate and the inbound webhook fallback, and the
 *   sender config read by send-whatsapp. Only the gated whatsapp_settings
 *   writer (POST /settings/integrations/whatsapp) may create a routing claim.
 * - `config`, `taxConfig`, `calendar`, `translations` — written only through
 *   their organization writers (TENANT_SETTINGS_KEYS) with their own DTO
 *   bounds and OrganizationTenantRootGuard.
 *
 * Comparison is case-insensitive so a near-duplicate key cannot shadow a
 * reserved one in a reader that normalizes case.
 */
export const RESERVED_TENANT_SETTINGS_KEYS = [
  'whatsapp',
  'config',
  'taxConfig',
  'calendar',
  'translations',
] as const;

const RESERVED = new Set(
  RESERVED_TENANT_SETTINGS_KEYS.map((key) => key.toLowerCase()),
);

/** Return the reserved top-level keys present in a settings patch. */
export function reservedTenantSettingsKeys(value: unknown): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  return Object.keys(value).filter((key) => RESERVED.has(key.toLowerCase()));
}

export function reservedTenantSettingsMessage(keys: string[]): string {
  return (
    `settings cannot set ${keys.join(', ')}: ` +
    'these keys have their own validated settings endpoints'
  );
}
