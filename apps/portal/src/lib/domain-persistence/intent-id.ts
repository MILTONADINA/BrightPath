/**
 * Client intent ids for feature 14 mutations. One intent id is sent as both the
 * `Idempotency-Key` header and the body `intent_id`; a retry of the same
 * request reuses it, and changed details get a new one (the server refuses an
 * intent reused with different details).
 */

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** RFC 4122 version 4 UUID from the platform CSPRNG. */
export function newIntentId(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID();
  if (typeof cryptoApi?.getRandomValues !== 'function') {
    throw new Error('A secure random source is required to create a request reference');
  }
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const text = hex(bytes);
  return `${text.slice(0, 8)}-${text.slice(8, 12)}-${text.slice(12, 16)}-${text.slice(16, 20)}-${text.slice(20)}`;
}

/**
 * Keeps one intent id per distinct request. `intentFor(slot, digest)` returns the
 * same id while the digest is unchanged and a fresh id once it changes.
 */
export interface IntentSlot {
  intentId: string;
  digest: string;
}

export function intentFor(previous: IntentSlot | null, digest: string): IntentSlot {
  if (previous && previous.digest === digest) return previous;
  return { intentId: newIntentId(), digest };
}
