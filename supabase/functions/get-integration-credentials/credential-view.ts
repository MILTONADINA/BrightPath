// Non-secret projection of a tenant's integration settings row.
//
// SECURITY (F1193). This edge function used to DECRYPT and return provider
// secrets: `decrypted[field] = masked ? "****..." : decryptedValue` with
// `masked` defaulting to FALSE, so any allowlisted admin role could pull the
// tenant's M-Pesa consumer_secret + passkey, SMS/WhatsApp API key or SMTP
// password back out in plaintext over HTTP. The canonical NestJS settings path
// treats exactly those columns as WRITE-ONLY (see
// backend/src/settings/settings-comms-secrets.util.ts: safeApiKeyView /
// safeMpesaView strip the secret and expose only `is_configured`), so this URL
// was a parallel read channel that defeated that boundary and turned one
// compromised admin session into permanent, reusable provider credentials.
//
// The projection here mirrors the backend's: every secret column is dropped and
// replaced by a single `is_configured` boolean. Nothing decrypts anything.

/** Encrypted columns per integration type — never returned to a client. */
export const SECRET_COLUMNS: Record<string, string[]> = {
  mpesa: ["consumer_secret", "passkey"],
  sms: ["api_key_encrypted"],
  whatsapp: ["api_key_encrypted"],
  email: ["smtp_password"],
};

/**
 * The column whose presence means "this integration has credentials stored",
 * matching the backend's is_configured flag (M-Pesa keys off consumer_secret).
 */
const CONFIGURED_BY: Record<string, string> = {
  mpesa: "consumer_secret",
  sms: "api_key_encrypted",
  whatsapp: "api_key_encrypted",
  email: "smtp_password",
};

export const TABLE_MAP: Record<string, string> = {
  mpesa: "mpesa_settings",
  sms: "sms_settings",
  whatsapp: "whatsapp_settings",
  email: "email_settings",
};

/**
 * Strip every secret column and expose an `is_configured` flag instead.
 * Unknown types keep NO columns beyond the flag: failing closed on an
 * unexpected type is better than echoing a row we have no redaction list for.
 */
export function safeCredentialView(
  type: string,
  row: Record<string, unknown> | null,
): (Record<string, unknown> & { is_configured: boolean }) | null {
  if (!row) return null;
  const secrets = SECRET_COLUMNS[type];
  if (!secrets) return { is_configured: false };

  const flagColumn = CONFIGURED_BY[type];
  const flagValue = row[flagColumn];
  const isConfigured = typeof flagValue === "string"
    ? flagValue.length > 0
    : flagValue !== null && flagValue !== undefined;

  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (secrets.includes(key)) continue;
    safe[key] = value;
  }
  return { ...safe, is_configured: isConfigured };
}
