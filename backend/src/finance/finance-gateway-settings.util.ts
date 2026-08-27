import { InternalServerErrorException } from '@nestjs/common';

/**
 * Pure helpers for payment-gateway secret handling — kept out of the service so
 * it stays under the god-file limit and the logic is unit-testable in isolation.
 * Secrets are write-only: never echoed back to a client, only merged/encrypted.
 */

/**
 * Decrypt the stored secret blob. A missing `_enc` means "genuinely not
 * configured" → empty config. A DECRYPT FAILURE is an infrastructure fault
 * (rotated/missing ENCRYPTION_KEY), NOT an absent config: masking it as {} makes
 * the admin UI render blank credential fields, and the next save would write
 * those blanks over still-live M-Pesa/Stripe secrets whose ciphertext is then
 * unrecoverable. Fail loud instead.
 */
export function decryptGatewaySettings(
  settings: unknown,
  decrypt: (cipher: string) => string,
): Record<string, unknown> {
  const enc = (settings as { _enc?: string })?._enc;
  if (!enc) return {};
  try {
    return JSON.parse(decrypt(enc)) as Record<string, unknown>;
  } catch {
    throw new InternalServerErrorException(
      'Stored payment-gateway credentials could not be decrypted (ENCRYPTION_KEY mismatch or corrupt data). Restore the correct key before reading or saving gateway settings.',
    );
  }
}

/** True if the decrypted config holds at least one real secret value. */
export function hasGatewaySecrets(config: Record<string, unknown>): boolean {
  return ['consumer_secret', 'passkey', 'secret_key'].some(
    (k) => typeof config[k] === 'string' && config[k].length > 0,
  );
}

const REQUIRED_GATEWAY_FIELDS: Record<string, readonly string[]> = {
  mpesa: ['consumer_key', 'consumer_secret', 'business_shortcode', 'passkey'],
  stripe: ['publishable_key', 'secret_key', 'webhook_secret'],
  mtn: ['api_key', 'collection_url', 'currency'],
  airtel: ['api_key', 'collection_url', 'currency'],
};

/** Provider-specific charge readiness; one secret is never a complete setup. */
export function isGatewayReady(
  gateway: string,
  config: Record<string, unknown>,
): boolean {
  const required = REQUIRED_GATEWAY_FIELDS[gateway];
  if (!required) return hasGatewaySecrets(config);
  return required.every(
    (field) =>
      typeof config[field] === 'string' && config[field].trim().length > 0,
  );
}

/** Runtime prerequisites that must exist before provider state is created. */
export function isGatewayDispatchReady(
  gateway: string,
  config: Record<string, unknown>,
): boolean {
  if (!isGatewayReady(gateway, config)) return false;
  if (gateway === 'stripe') {
    return stripeKeysMatchMode(config, config.is_test_mode !== false);
  }
  if (gateway !== 'mpesa') return true;
  if (typeof config.callback_url !== 'string') return false;
  try {
    return new URL(config.callback_url).protocol === 'https:';
  } catch {
    return false;
  }
}

const STRIPE_PUBLISHABLE_KEY = /^pk_(test|live)_\S+$/;
const STRIPE_SECRET_KEY = /^sk_(test|live)_\S+$/;
const STRIPE_WEBHOOK_SECRET = /^whsec_\S+$/;

function stripeKeyMode(value: unknown, pattern: RegExp): boolean | null {
  if (typeof value !== 'string' || /\s/.test(value)) return null;
  const match = pattern.exec(value);
  if (!match) return null;
  return match[1] === 'test';
}

/** Stripe key roles and modes must be exact before any provider dispatch. */
export function stripeKeysMatchMode(
  config: Record<string, unknown>,
  testMode: boolean,
): boolean {
  const publishableMode = stripeKeyMode(
    config.publishable_key,
    STRIPE_PUBLISHABLE_KEY,
  );
  const secretMode = stripeKeyMode(config.secret_key, STRIPE_SECRET_KEY);
  return (
    publishableMode !== null &&
    secretMode !== null &&
    publishableMode === secretMode &&
    publishableMode === testMode &&
    typeof config.webhook_secret === 'string' &&
    !/\s/.test(config.webhook_secret) &&
    STRIPE_WEBHOOK_SECRET.test(config.webhook_secret)
  );
}

/**
 * Overlay only the provided (non-empty) fields onto the existing secret blob, so
 * a save that omits/blanks a secret PRESERVES the previously stored value rather
 * than wiping it. This is what lets the UI keep secret fields write-only.
 */
export function mergeGatewaySecrets(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
): Record<string, unknown> {
  const merged = { ...existing };
  for (const [k, v] of Object.entries(incoming)) {
    if (v !== undefined && v !== null && v !== '') merged[k] = v;
  }
  return merged;
}

/**
 * The SAFE, client-facing view of a gateway config: enablement state, a
 * configured flag, and only non-secret identifiers (M-Pesa shortcode, Stripe
 * publishable key — both public by design). Secrets are never included.
 */
export function safeGatewayView(
  gateway: string,
  config: Record<string, unknown>,
  row: { is_active: boolean | null; test_mode: boolean | null },
): Record<string, unknown> {
  const stripeTestMode = row.test_mode ?? true;
  const configured =
    gateway === 'stripe'
      ? isGatewayReady(gateway, config) &&
        stripeKeysMatchMode(config, stripeTestMode)
      : isGatewayReady(gateway, config);
  const safe: Record<string, unknown> = {
    is_enabled:
      (row.is_active ?? false) && (gateway !== 'stripe' || configured),
    is_configured: configured,
  };
  if (gateway === 'mpesa') {
    safe.is_sandbox = row.test_mode ?? true;
    if (config.business_shortcode)
      safe.business_shortcode = config.business_shortcode;
  } else if (gateway === 'stripe') {
    safe.is_test_mode = stripeTestMode;
    if (
      typeof config.publishable_key === 'string' &&
      stripeKeyMode(config.publishable_key, STRIPE_PUBLISHABLE_KEY) !== null
    ) {
      safe.publishable_key = config.publishable_key;
    }
  }
  return safe;
}

export function gatewayErrorMessage(_error: unknown): string {
  return 'Connection failed';
}
