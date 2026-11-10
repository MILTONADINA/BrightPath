import { createHash, createPublicKey, verify } from 'crypto';

/**
 * FR-012 (BP-BLUEPRINT-0585-001): Ed25519 verification over the exact document bytes.
 * The digest is computed here, on the server, from the bytes received; a caller-supplied
 * digest is never trusted.
 */

export const TRANSCRIPT_MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const ED25519_SIGNATURE_BYTES = 64;

export function digestOf(bytes: Buffer): string {
  return `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
}

/** True only when the signature verifies over these exact bytes with this public key. */
export function verifyEd25519Signature(
  bytes: Buffer,
  signature: Buffer,
  publicKeyPem: string,
): boolean {
  if (signature.length !== ED25519_SIGNATURE_BYTES) return false;
  try {
    return verify(null, bytes, createPublicKey(publicKeyPem), signature);
  } catch {
    return false;
  }
}
