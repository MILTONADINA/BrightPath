/**
 * Decryption of tenant gateway settings for webhook verification.
 *
 * The backend stores each tenant gateway's secrets as `settings._enc`, the
 * base64 envelope of EncryptionService (IV + tag + ciphertext, AES-256-GCM,
 * key derived from ENCRYPTION_KEY). Edge functions that must verify a provider
 * event with a tenant's OWN credentials (Stripe tenant signing secrets, M-Pesa
 * tenant query credentials) decrypt that envelope here, with the same scheme.
 *
 * Failures are reported as GatewaySettingsDecryptionError with a machine
 * reason only; each caller maps it to its own provider-specific error so no
 * provider name or secret ever reaches this module's messages.
 */

export type GatewaySettingsDecryptionReason =
  | "key-unavailable"
  | "undecryptable";

export class GatewaySettingsDecryptionError extends Error {
  constructor(readonly reason: GatewaySettingsDecryptionReason) {
    super(
      reason === "key-unavailable"
        ? "ENCRYPTION_KEY is unavailable"
        : "Stored gateway settings could not be decrypted",
    );
    this.name = "GatewaySettingsDecryptionError";
  }
}

const textEncoder = new TextEncoder();

function decodeBase64(value: string): Uint8Array {
  try {
    return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
  } catch {
    throw new GatewaySettingsDecryptionError("undecryptable");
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
    throw new GatewaySettingsDecryptionError("key-unavailable");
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
  throw new GatewaySettingsDecryptionError("undecryptable");
}
