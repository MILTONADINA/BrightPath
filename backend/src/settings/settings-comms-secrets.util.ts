/**
 * Pure helpers for communication-integration secret handling (R11-10), kept out
 * of SettingsCommsService so it stays under the god-file limit and the
 * redaction logic is unit-testable in isolation.
 *
 * Provider credentials are write-only: the find* projections include the secret
 * columns ONLY so we can derive an `is_configured` flag — the secret value is
 * then stripped here and NEVER returned to the client. Mirrors
 * finance-gateway-settings' safeGatewayView.
 */

/** Prisma select for sms_settings — secret column included only for the flag. */
export const SMS_SETTINGS_SELECT = {
  id: true,
  tenant_id: true,
  provider: true,
  sender_id: true,
  is_active: true,
  daily_limit: true,
  api_key_encrypted: true,
  created_at: true,
  updated_at: true,
} as const;

/** Prisma select for mpesa_settings — secret columns included only for the flag. */
export const MPESA_SETTINGS_SELECT = {
  id: true,
  tenant_id: true,
  consumer_key: true,
  environment: true,
  shortcode: true,
  consumer_secret: true,
  passkey: true,
  created_at: true,
  updated_at: true,
} as const;

/** Prisma select for whatsapp_settings — secret column included only for the flag. */
export const WHATSAPP_SETTINGS_SELECT = {
  id: true,
  tenant_id: true,
  provider: true,
  phone_number_id: true,
  business_account_id: true,
  is_active: true,
  api_key_encrypted: true,
  created_at: true,
  updated_at: true,
} as const;

/** Strip the api_key secret, expose an is_configured flag (SMS / WhatsApp). */
export function safeApiKeyView<T extends { api_key_encrypted: string | null }>(
  row: T | null,
): (Omit<T, 'api_key_encrypted'> & { is_configured: boolean }) | null {
  if (!row) return null;
  const { api_key_encrypted, ...safe } = row;
  return { ...safe, is_configured: !!api_key_encrypted };
}

/** Strip the M-Pesa consumer_secret/passkey, expose an is_configured flag. */
export function safeMpesaView<
  T extends { consumer_secret: string | null; passkey: string | null },
>(
  row: T | null,
):
  | (Omit<T, 'consumer_secret' | 'passkey'> & { is_configured: boolean })
  | null {
  if (!row) return null;
  const isConfigured = !!row.consumer_secret;
  // Drop both secret columns; never return them to the client.
  const { consumer_secret: _cs, passkey: _pk, ...safe } = row;
  return { ...safe, is_configured: isConfigured };
}
