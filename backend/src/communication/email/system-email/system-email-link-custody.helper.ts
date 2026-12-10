/**
 * Slice C: in-process custody of the exactly-rendered single-use ceremony link.
 *
 * `bff_ceremony_links` stores only a keyed digest of the token, so the purpose
 * resolver cannot rebuild the bearer URL from the persisted row alone.
 * ESE "Durable intent, effect and audit" allows exactly one alternative:
 * "otherwise render while the secret is held and fail closed on loss". This
 * holder keeps the link only for the issuing process, only while the delivery
 * adapter runs, and only under the durable issuance id it belongs to. Nothing
 * is persisted, logged, serialised or queued: a restarted or foreign process
 * finds no entry, the resolver refuses, and the boundary denies before any
 * provider call.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_URL_BYTES = 2048;

export interface SystemEmailLinkCustodyOptions {
  /** Hard cap on simultaneously held links; a full holder denies new holds. */
  readonly maxEntries?: number;
  /** Hard cap on how long one held link may live, independent of release(). */
  readonly ttlMs?: number;
  readonly now?: () => number;
}

interface HeldLink {
  readonly url: string;
  readonly expiresAt: number;
  readonly invitation?: SystemEmailInvitationLink;
}

/** Process-local input, not authority: the resolver must match persisted digests and scope. */
export interface SystemEmailInvitationLink {
  readonly url: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly contactEmail: string;
}

export class SystemEmailLinkCustody {
  private readonly entries = new Map<string, HeldLink>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private readonly now: () => number;

  constructor(options: SystemEmailLinkCustodyOptions = {}) {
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

  /** Holds the one link for this issuance; a malformed or full holder denies it. */
  hold(issuanceId: string, url: string): void {
    if (
      !UUID.test(issuanceId) ||
      typeof url !== 'string' ||
      Buffer.byteLength(url, 'utf8') > MAX_URL_BYTES
    )
      throw new Error('SYSTEM_EMAIL_CUSTODY_DENIED');
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new Error('SYSTEM_EMAIL_CUSTODY_DENIED');
    }
    if (
      parsed.protocol !== 'https:' ||
      parsed.origin !== url.slice(0, parsed.origin.length) ||
      !!parsed.username ||
      !!parsed.password
    )
      throw new Error('SYSTEM_EMAIL_CUSTODY_DENIED');
    this.prune();
    if (!this.entries.has(issuanceId) && this.entries.size >= this.maxEntries)
      throw new Error('SYSTEM_EMAIL_CUSTODY_FULL');
    this.entries.set(issuanceId, {
      url,
      expiresAt: this.now() + this.ttlMs,
    });
  }

  /** The held link for this issuance, or null once it expired or was released. */
  take(issuanceId: string): string | null {
    if (!UUID.test(issuanceId)) return null;
    this.prune();
    return this.entries.get(issuanceId)?.url ?? null;
  }

  /** One active delivery owns this secret; concurrent holds may not replace it. */
  holdInvitation(issuanceId: string, source: SystemEmailInvitationLink): void {
    if (
      ![source.tenantId, source.organizationId].every(
        (value) => typeof value === 'string' && UUID.test(value),
      ) ||
      typeof source.contactEmail !== 'string' ||
      source.contactEmail.length > 254 ||
      !/^[^\s@<>,;\r\n]+@[^\s@<>,;\r\n]+\.[^\s@<>,;\r\n]+$/.test(
        source.contactEmail.trim(),
      )
    )
      throw new Error('SYSTEM_EMAIL_CUSTODY_DENIED');
    this.prune();
    if (this.entries.has(issuanceId))
      throw new Error('SYSTEM_EMAIL_CUSTODY_BUSY');
    this.hold(issuanceId, source.url);
    const held = this.entries.get(issuanceId);
    if (!held) throw new Error('SYSTEM_EMAIL_CUSTODY_DENIED');
    this.entries.set(issuanceId, {
      ...held,
      invitation: Object.freeze({ ...source }),
    });
  }

  invitation(issuanceId: string): SystemEmailInvitationLink | null {
    if (!this.take(issuanceId)) return null;
    return this.entries.get(issuanceId)?.invitation ?? null;
  }

  /** Drops the held link; the adapter releases it as soon as delivery returned. */
  release(issuanceId: string): void {
    this.entries.delete(issuanceId);
  }

  private prune(): void {
    const now = this.now();
    for (const [id, held] of this.entries)
      if (held.expiresAt <= now) this.entries.delete(id);
  }
}
