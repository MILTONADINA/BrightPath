/**
 * Feature 18 client intent (FR-003).
 *
 * Every effectful call carries a client-generated `intent_id` in the body and
 * the same value in the `Idempotency-Key` header. A retry of the same request
 * reuses the same intent, so the server answers with the effect it already
 * issued. The intent lives in memory only: it is never written to storage and
 * no request is queued for later (FR-006).
 */

/** RFC 4122 version 4 identifier from the platform CSPRNG. */
export function newIntentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
  return [
    hex.slice(0, 4).join(''),
    hex.slice(4, 6).join(''),
    hex.slice(6, 8).join(''),
    hex.slice(8, 10).join(''),
    hex.slice(10, 16).join(''),
  ].join('-');
}

/** Request config binding the header to the body intent. */
export function intentRequestConfig(intentId: string): {
  headers: Record<string, string>;
} {
  return { headers: { 'Idempotency-Key': intentId } };
}

/**
 * Holds one intent per distinct request. The same request (same key) always
 * gets the same intent, so a retry after a lost response cannot record twice;
 * a changed request gets a new intent, so it never reuses an old one.
 */
export class IntentLedger {
  private current: { key: string; intentId: string } | null = null;

  intentFor(requestKey: string): string {
    if (!this.current || this.current.key !== requestKey) {
      this.current = { key: requestKey, intentId: newIntentId() };
    }
    return this.current.intentId;
  }

  /** Forget the intent once the user starts a new, separate record. */
  clear(): void {
    this.current = null;
  }
}
