/**
 * Slice C: in-process custody of the exactly-issued one-time verification code.
 *
 * `verification_codes` stores only a keyed digest of the code (INV-SEC-062), so
 * a purpose resolver cannot rebuild the code from the persisted row. ESE
 * "Durable intent, effect and audit" allows exactly one alternative:
 * "otherwise render while the secret is held and fail closed on loss". This
 * holder keeps the code only for the minting process, only while the delivery
 * adapter runs, and only under the durable challenge id it belongs to. Nothing
 * is persisted, logged, serialised or queued: a restarted or foreign process
 * finds no entry, the resolver refuses, and the boundary denies before any
 * provider call. A code is never reconstructed from its stored hash.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Both installed code purposes mint exactly six digits. */
const CODE = /^\d{6}$/;

export interface SystemEmailCodeCustodyOptions {
  /** Hard cap on simultaneously held codes; a full holder denies new holds. */
  readonly maxEntries?: number;
  /** Hard cap on how long one held code may live, independent of release(). */
  readonly ttlMs?: number;
  readonly now?: () => number;
}

interface HeldCode {
  readonly code: string;
  readonly expiresAt: number;
}

export class SystemEmailCodeCustody {
  private readonly entries = new Map<string, HeldCode>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private readonly now: () => number;

  constructor(options: SystemEmailCodeCustodyOptions = {}) {
    this.maxEntries = options.maxEntries ?? 64;
    this.ttlMs = options.ttlMs ?? 120_000;
    this.now = options.now ?? Date.now;
    if (
      !Number.isSafeInteger(this.maxEntries) ||
      this.maxEntries < 1 ||
      this.maxEntries > 1024 ||
      !Number.isSafeInteger(this.ttlMs) ||
      this.ttlMs < 1 ||
      this.ttlMs > 900_000
    )
      throw new Error('SYSTEM_EMAIL_CUSTODY_CONFIG');
  }

  /** Holds the one code for this challenge; a malformed or full holder denies it. */
  hold(challengeId: string, code: string): void {
    if (!UUID.test(challengeId) || typeof code !== 'string' || !CODE.test(code))
      throw new Error('SYSTEM_EMAIL_CUSTODY_DENIED');
    this.prune();
    if (!this.entries.has(challengeId) && this.entries.size >= this.maxEntries)
      throw new Error('SYSTEM_EMAIL_CUSTODY_FULL');
    this.entries.set(challengeId, {
      code,
      expiresAt: this.now() + this.ttlMs,
    });
  }

  /** The held code for this challenge, or null once it expired or was released. */
  take(challengeId: string): string | null {
    if (!UUID.test(challengeId)) return null;
    this.prune();
    return this.entries.get(challengeId)?.code ?? null;
  }

  /** Drops the held code; the adapter releases it as soon as delivery returned. */
  release(challengeId: string): void {
    this.entries.delete(challengeId);
  }

  private prune(): void {
    const now = this.now();
    for (const [id, held] of this.entries)
      if (held.expiresAt <= now) this.entries.delete(id);
  }
}
