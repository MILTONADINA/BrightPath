// deno-lint-ignore no-explicit-any
type WebhookDb = { from(table: string): any };

export class StripeWebhookVerificationError extends Error {
  constructor(message: string, readonly status: 400 | 503) {
    super(message);
    this.name = "StripeWebhookVerificationError";
  }
}

interface TenantSecretCandidate {
  tenantId: string;
  secret: string;
  livemode: boolean;
}

export type StripeAccountProvenance =
  | { source: "platform"; tenantId: null }
  | { source: "tenant"; tenantId: string };

const textEncoder = new TextEncoder();

function decodeBase64(value: string): Uint8Array {
  try {
    return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
  } catch {
    throw new StripeWebhookVerificationError(
      "Stored Stripe webhook credentials could not be decrypted",
      503,
    );
  }
}

async function deriveGatewayKey(
  encryptionKey: string,
  legacy: boolean,
): Promise<CryptoKey> {
  if (legacy) {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      textEncoder.encode(encryptionKey),
    );
    return await crypto.subtle.importKey(
      "raw",
      digest,
      { name: "AES-GCM" },
      false,
      ["decrypt"],
    );
  }
  const material = await crypto.subtle.importKey(
    "raw",
    textEncoder.encode(encryptionKey),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: textEncoder.encode("brightpath-aes256-salt"),
      iterations: 100_000,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
}

async function decryptWithKey(
  packed: Uint8Array,
  encryptionKey: string,
  legacy: boolean,
): Promise<string> {
  if (packed.length <= 32) throw new Error("ciphertext is truncated");
  const iv = packed.slice(0, 16);
  const authTag = packed.slice(16, 32);
  const ciphertext = packed.slice(32);
  // WebCrypto expects the GCM tag after the ciphertext, while the NestJS
  // EncryptionService stores base64(IV + tag + ciphertext).
  const ciphertextAndTag = new Uint8Array(ciphertext.length + authTag.length);
  ciphertextAndTag.set(ciphertext);
  ciphertextAndTag.set(authTag, ciphertext.length);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv, tagLength: 128 },
    await deriveGatewayKey(encryptionKey, legacy),
    ciphertextAndTag,
  );
  return new TextDecoder().decode(plaintext);
}

/** Decrypt the exact envelope written by backend EncryptionService. */
export async function decryptGatewaySettingsForWebhook(
  encrypted: string,
  encryptionKey: string,
): Promise<Record<string, unknown>> {
  if (!encryptionKey || encryptionKey.length < 32) {
    throw new StripeWebhookVerificationError(
      "ENCRYPTION_KEY is unavailable for tenant Stripe verification",
      503,
    );
  }
  const packed = decodeBase64(encrypted);
  for (const legacy of [false, true]) {
    try {
      const value = JSON.parse(
        await decryptWithKey(packed, encryptionKey, legacy),
      );
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new Error("settings are not an object");
      }
      return value as Record<string, unknown>;
    } catch {
      // Try the legacy SHA-256-derived key after the current PBKDF2 key.
    }
  }
  throw new StripeWebhookVerificationError(
    "Stored Stripe webhook credentials could not be decrypted",
    503,
  );
}

/**
 * Read only the candidate provider reference needed to select a verification
 * secret. No amount, tenant, metadata, type, or status from this unverified
 * JSON is trusted or used for settlement.
 */
export function unverifiedStripePaymentReference(body: string): string | null {
  try {
    const parsed = JSON.parse(body) as {
      data?: { object?: { id?: unknown; payment_intent?: unknown } };
    };
    const object = parsed?.data?.object;
    if (typeof object?.payment_intent === "string") {
      return object.payment_intent;
    }
    return typeof object?.id === "string" ? object.id : null;
  } catch {
    return null;
  }
}

async function tenantForPaymentReference(
  db: WebhookDb,
  reference: string,
): Promise<string | null> {
  // Tenant Stripe credentials create student-fee PaymentIntents only. Owner
  // subscriptions are created by the platform Stripe account and must never
  // let an unverified subscription reference select a tenant signing secret.
  const { data, error } = await db
    .from("payments")
    .select("tenant_id")
    .eq("payment_reference", reference)
    .eq("payment_method", "stripe")
    .limit(2);
  if (error) {
    throw new StripeWebhookVerificationError(
      "Tenant Stripe verification lookup failed",
      503,
    );
  }
  const rows = Array.isArray(data) ? data : [];
  const tenantIds = rows
    .map((row: { tenant_id?: unknown }) => row.tenant_id)
    .filter((value: unknown): value is string => typeof value === "string");
  return tenantIds.length === 1 && tenantIds.length === rows.length
    ? tenantIds[0]
    : null;
}

export function stripeModeFromPlatformSecret(
  secret: string | null | undefined,
): boolean | null {
  if (typeof secret !== "string") return null;
  if (secret.startsWith("sk_live_")) return true;
  if (secret.startsWith("sk_test_")) return false;
  return null;
}

function exactEventLivemode(event: unknown): boolean | null {
  if (!event || typeof event !== "object" || Array.isArray(event)) return null;
  const livemode = (event as { livemode?: unknown }).livemode;
  return typeof livemode === "boolean" ? livemode : null;
}

export async function resolveTenantStripeWebhookSecret(
  db: WebhookDb,
  body: string,
  encryptionKey: string,
): Promise<TenantSecretCandidate | null> {
  const reference = unverifiedStripePaymentReference(body);
  if (!reference) return null;
  const tenantId = await tenantForPaymentReference(db, reference);
  if (!tenantId) return null;

  const { data: row, error } = await db
    .from("payment_gateway_settings")
    .select("settings, is_active, test_mode")
    .eq("tenant_id", tenantId)
    .eq("gateway", "stripe")
    .maybeSingle();
  if (error) {
    throw new StripeWebhookVerificationError(
      "Tenant Stripe settings lookup failed",
      503,
    );
  }
  if (!row || row.is_active !== true) return null;
  if (typeof row.test_mode !== "boolean") {
    throw new StripeWebhookVerificationError(
      "Tenant Stripe settings mode is invalid",
      503,
    );
  }
  const encrypted = row.settings && typeof row.settings === "object"
    ? (row.settings as { _enc?: unknown })._enc
    : null;
  if (typeof encrypted !== "string" || !encrypted) return null;
  const settings = await decryptGatewaySettingsForWebhook(
    encrypted,
    encryptionKey,
  );
  const secret = settings.webhook_secret;
  return typeof secret === "string" && secret.length > 0
    ? { tenantId, secret, livemode: !row.test_mode }
    : null;
}

/**
 * Select the API credential for provider follow-ups from VERIFIED provenance.
 * A tenant-authenticated event must never fall back to the platform account.
 */
export async function resolveStripeLifecycleAccountSecret(options: {
  db: WebhookDb;
  provenance: StripeAccountProvenance;
  platformSecretKey?: string | null;
  encryptionKey: string;
  expectedLivemode: boolean;
}): Promise<string> {
  if (typeof options.expectedLivemode !== "boolean") {
    throw new StripeWebhookVerificationError(
      "Verified Stripe event mode is invalid",
      503,
    );
  }
  if (options.provenance.source === "platform") {
    if (!options.platformSecretKey) {
      throw new StripeWebhookVerificationError(
        "Platform Stripe lifecycle account is unavailable",
        503,
      );
    }
    if (
      stripeModeFromPlatformSecret(options.platformSecretKey) !==
        options.expectedLivemode
    ) {
      throw new StripeWebhookVerificationError(
        "Platform Stripe lifecycle credential mode is invalid",
        503,
      );
    }
    return options.platformSecretKey;
  }
  const { data: row, error } = await options.db
    .from("payment_gateway_settings")
    .select("settings, is_active, test_mode")
    .eq("tenant_id", options.provenance.tenantId)
    .eq("gateway", "stripe")
    .maybeSingle();
  if (error) {
    throw new StripeWebhookVerificationError(
      "Tenant Stripe lifecycle settings lookup failed",
      503,
    );
  }
  if (
    row?.is_active === true &&
    (typeof row.test_mode !== "boolean" ||
      !row.test_mode !== options.expectedLivemode)
  ) {
    throw new StripeWebhookVerificationError(
      "Tenant Stripe lifecycle credential mode is invalid",
      503,
    );
  }
  const encrypted = row?.is_active === true && row.settings &&
      typeof row.settings === "object"
    ? (row.settings as { _enc?: unknown })._enc
    : null;
  if (typeof encrypted !== "string" || !encrypted) {
    throw new StripeWebhookVerificationError(
      "Tenant Stripe lifecycle account is unavailable",
      503,
    );
  }
  const settings = await decryptGatewaySettingsForWebhook(
    encrypted,
    options.encryptionKey,
  );
  const secret = settings.secret_key;
  if (typeof secret !== "string" || !secret) {
    throw new StripeWebhookVerificationError(
      "Tenant Stripe lifecycle account is unavailable",
      503,
    );
  }
  if (stripeModeFromPlatformSecret(secret) !== options.expectedLivemode) {
    throw new StripeWebhookVerificationError(
      "Tenant Stripe lifecycle credential mode is invalid",
      503,
    );
  }
  return secret;
}

export async function verifyStripeWebhookEvent<T>(options: {
  db: WebhookDb;
  body: string;
  signature: string;
  platformSecret?: string | null;
  platformLivemode?: boolean | null;
  encryptionKey?: string | null;
  verify: (body: string, signature: string, secret: string) => Promise<T>;
}): Promise<
  { event: T; source: "platform" | "tenant"; tenantId: string | null }
> {
  if (options.platformSecret) {
    let platformEvent: T | undefined;
    try {
      platformEvent = await options.verify(
        options.body,
        options.signature,
        options.platformSecret,
      );
    } catch {
      // A tenant-owned event legitimately fails the platform endpoint secret.
    }
    if (platformEvent !== undefined) {
      if (
        typeof options.platformLivemode !== "boolean" ||
        exactEventLivemode(platformEvent) !== options.platformLivemode
      ) {
        throw new StripeWebhookVerificationError("Invalid signature", 400);
      }
      return { event: platformEvent, source: "platform", tenantId: null };
    }
  }

  const candidate = await resolveTenantStripeWebhookSecret(
    options.db,
    options.body,
    options.encryptionKey ?? "",
  );
  if (candidate) {
    try {
      const event = await options.verify(
        options.body,
        options.signature,
        candidate.secret,
      );
      if (exactEventLivemode(event) !== candidate.livemode) {
        throw new Error("Stripe event mode does not match tenant settings");
      }
      return {
        event,
        source: "tenant",
        tenantId: candidate.tenantId,
      };
    } catch {
      // Return one generic signature failure below; never reveal which tenant
      // reference or configured endpoint secret was selected.
    }
  }
  throw new StripeWebhookVerificationError("Invalid signature", 400);
}
