/**
 * Stable intents for clinical mutations (FR-011, INV-CONC-002/006).
 *
 * Every clinical mutation carries a body `intent_id` and the same value as the
 * `Idempotency-Key` header. A retry of the same payload (lost response,
 * "not confirmed", double click) replays the same intent so the server returns
 * the original outcome instead of recording twice. A changed payload (for
 * example after re-reading a superseded order) gets a new intent, because the
 * same key with different content is a conflict at the server.
 *
 * Nothing here is persisted: intents live in component memory only. Clinical
 * work is online-only and nothing is saved locally (feature 07, Offline).
 */

/** RFC 4122 v4 UUID from the platform CSPRNG. */
export function newClinicalIntentId(): string {
  const cryptoApi: Crypto | undefined =
    typeof globalThis !== 'undefined' ? (globalThis.crypto as Crypto | undefined) : undefined;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoApi.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  // No CSPRNG: refuse rather than mint a guessable key for a clinical effect.
  throw new Error('A secure random source is required to record clinical data.');
}

/** Deterministic, order-independent serialisation of a payload for comparison. */
export function canonicalPayload(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalPayload).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((k) => record[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalPayload(record[k])}`).join(',')}}`;
}

/**
 * Holds one intent per distinct payload for the life of a form. `intentFor`
 * returns the same id for the same payload and a fresh id when it changes.
 * `settle` is called after a confirmed outcome so the next submission of the
 * form is a new intent.
 */
export class ClinicalIntentTracker {
  private payloadKey: string | null = null;
  private intentId: string | null = null;

  constructor(private readonly mint: () => string = newClinicalIntentId) {}

  intentFor(payload: unknown): string {
    const key = canonicalPayload(payload);
    if (this.intentId === null || this.payloadKey !== key) {
      this.payloadKey = key;
      this.intentId = this.mint();
    }
    return this.intentId;
  }

  settle(): void {
    this.payloadKey = null;
    this.intentId = null;
  }
}

/** Headers for a clinical mutation; the key equals the body intent id. */
export function clinicalMutationHeaders(intentId: string): Record<string, string> {
  return { 'Idempotency-Key': intentId };
}
