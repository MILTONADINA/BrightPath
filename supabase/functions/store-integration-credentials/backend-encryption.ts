const PBKDF2_SALT = "brightpath-aes256-salt";
const PBKDF2_ITERATIONS = 100_000;
const IV_BYTES = 16;
const AUTH_TAG_BYTES = 16;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/**
 * Encrypt in the exact envelope consumed by backend EncryptionService:
 * PBKDF2-SHA256 key, then base64(16-byte IV | 16-byte GCM tag | ciphertext).
 */
export async function encryptForBackend(
  plaintext: string,
  passphrase: string,
  suppliedIv?: Uint8Array,
): Promise<string> {
  const encoder = new TextEncoder();
  const iv = suppliedIv ?? crypto.getRandomValues(new Uint8Array(IV_BYTES));
  if (iv.byteLength !== IV_BYTES) {
    throw new Error("AES-GCM IV must be 16 bytes");
  }

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: encoder.encode(PBKDF2_SALT),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  // WebCrypto returns ciphertext | tag; Node's backend envelope stores the tag
  // immediately after the IV, so split and reorder it explicitly.
  const encryptedAndTag = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      key,
      encoder.encode(plaintext),
    ),
  );
  const ciphertext = encryptedAndTag.slice(0, -AUTH_TAG_BYTES);
  const authTag = encryptedAndTag.slice(-AUTH_TAG_BYTES);
  const packed = new Uint8Array(IV_BYTES + AUTH_TAG_BYTES + ciphertext.length);
  packed.set(iv, 0);
  packed.set(authTag, IV_BYTES);
  packed.set(ciphertext, IV_BYTES + AUTH_TAG_BYTES);
  return bytesToBase64(packed);
}
