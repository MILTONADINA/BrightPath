import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { linkPurpose, type LinkCeremony } from './ceremony-catalogue';
import { ceremonyDigest, createCeremonyToken } from './ceremony-digest.helper';
import { ceremonyUnavailable } from './ceremony-errors.helper';
import {
  linkLifetimeMs,
  type WebCeremonyLimits,
} from './ceremony-limits.config';

/** In-flight claim lease; longer than the 10000 ms provider timeout. */
const CLAIM_LEASE_MS = 30_000;

type Db = Pick<PrismaService, '$transaction' | 'bff_ceremony_links'>;
type Tx = Prisma.TransactionClient;

export type LinkClaim =
  | {
      readonly outcome: 'CLAIMED';
      readonly linkId: string;
      readonly userId: string;
    }
  | {
      readonly outcome: 'REPLAYED';
      readonly linkId: string;
      readonly userId: string;
    }
  | {
      readonly outcome: 'INVALID';
      readonly linkId?: string;
      readonly reason: string;
    };

/**
 * Feature 42 recovery/setup links (`bff_ceremony_links`, closed class
 * PRE_PRINCIPAL_IDENTITY_CEREMONY: identity-scoped, no tenant exists yet;
 * scope is the server-resolved auth.users id, never caller input).
 * Single-use, time-bounded (recovery and setup link lifetimes), origin-bound,
 * with a bounded number of claim attempts and issues per account and purpose.
 * Every bound is the configured value (FR-013); without a valid configuration
 * every operation refuses before touching the database. Only the token digest
 * is stored.
 */
export class CeremonyLinkStore {
  constructor(
    private readonly db: Db,
    private readonly configured: WebCeremonyLimits | null,
  ) {}

  private get limits(): WebCeremonyLimits {
    if (!this.configured) throw ceremonyUnavailable();
    return this.configured;
  }

  private static digest(ceremony: LinkCeremony, token: string): string {
    return ceremonyDigest(`link:${linkPurpose(ceremony)}`, token);
  }

  /** Returns the plaintext token once, or null when the issue budget is spent. */
  async issue(
    userId: string,
    ceremony: LinkCeremony,
    origin: string,
    nowMs: number,
  ): Promise<{ token: string; linkId: string } | null> {
    const limits = this.limits;
    const purpose = linkPurpose(ceremony);
    const now = new Date(nowMs);
    const token = createCeremonyToken();
    try {
      return await this.db.$transaction(async (tx: Tx) => {
        // Serialise issues per (account, purpose) so the budget cannot race.
        await tx.$executeRaw(Prisma.sql`
          SELECT pg_advisory_xact_lock(hashtextextended(${`ceremony-link:${userId}:${purpose}`}::text, 0))`);
        const recent = await tx.bff_ceremony_links.count({
          where: {
            user_id: userId,
            purpose,
            created_at: {
              gte: new Date(nowMs - limits.issueWindowMs),
            },
          },
        });
        if (recent >= limits.issueLimit) return null;
        // One live link per account and purpose: a new link retires the old.
        await tx.bff_ceremony_links.updateMany({
          where: {
            user_id: userId,
            purpose,
            consumed_at: null,
            invalidated_at: null,
          },
          data: { invalidated_at: now },
        });
        const row = await tx.bff_ceremony_links.create({
          data: {
            user_id: userId,
            purpose,
            token_digest: CeremonyLinkStore.digest(ceremony, token),
            origin,
            created_at: now,
            expires_at: new Date(nowMs + linkLifetimeMs(ceremony, limits)),
          },
          select: { id: true },
        });
        return { token, linkId: row.id };
      });
    } catch {
      throw ceremonyUnavailable();
    }
  }

  /**
   * Reserve one claim attempt. A replay of the exact completed intent
   * reconciles to the first outcome (lost-response recovery, FR-016).
   */
  async claim(
    ceremony: LinkCeremony,
    token: string,
    origin: string,
    intentId: string,
    nowMs: number,
  ): Promise<LinkClaim> {
    const { claimAttempts } = this.limits;
    const purpose = linkPurpose(ceremony);
    const now = new Date(nowMs);
    let row;
    try {
      row = await this.db.bff_ceremony_links.findUnique({
        where: { token_digest: CeremonyLinkStore.digest(ceremony, token) },
      });
    } catch {
      throw ceremonyUnavailable();
    }
    if (!row || row.purpose !== purpose)
      return { outcome: 'INVALID', reason: 'UNKNOWN_LINK' };
    if (row.consumed_at !== null) {
      return row.completed_intent_id === intentId
        ? { outcome: 'REPLAYED', linkId: row.id, userId: row.user_id }
        : { outcome: 'INVALID', linkId: row.id, reason: 'ALREADY_USED' };
    }
    if (row.origin !== origin) {
      await this.invalidate(row.id, nowMs);
      return { outcome: 'INVALID', linkId: row.id, reason: 'ORIGIN_MISMATCH' };
    }
    if (row.invalidated_at !== null)
      return { outcome: 'INVALID', linkId: row.id, reason: 'INVALIDATED' };
    if (row.expires_at.getTime() <= nowMs)
      return { outcome: 'INVALID', linkId: row.id, reason: 'EXPIRED' };
    // One in-flight claim: another intent may take over only after the lease.
    const linkId = row.id;
    const reserved = await this.cas(() =>
      this.db.bff_ceremony_links.updateMany({
        where: {
          id: linkId,
          consumed_at: null,
          invalidated_at: null,
          expires_at: { gt: now },
          claim_attempts: { lt: claimAttempts },
          OR: [
            { claim_intent_id: null },
            { claim_intent_id: intentId },
            { claim_lease_until: { lte: now } },
          ],
        },
        data: {
          claim_attempts: { increment: 1 },
          claim_intent_id: intentId,
          claim_lease_until: new Date(nowMs + CLAIM_LEASE_MS),
        },
      }),
    );
    if (!reserved) {
      const live = row.claim_attempts + 1 < claimAttempts;
      if (live)
        return {
          outcome: 'INVALID',
          linkId: row.id,
          reason: 'CONCURRENT_CLAIM',
        };
      await this.invalidate(row.id, nowMs);
      return { outcome: 'INVALID', linkId: row.id, reason: 'CLAIMS_EXHAUSTED' };
    }
    return { outcome: 'CLAIMED', linkId: row.id, userId: row.user_id };
  }

  /** Consume exactly once; a concurrent completion loses. */
  async complete(
    linkId: string,
    intentId: string,
    nowMs: number,
  ): Promise<boolean> {
    return this.cas(() =>
      this.db.bff_ceremony_links.updateMany({
        where: {
          id: linkId,
          consumed_at: null,
          invalidated_at: null,
          claim_intent_id: intentId,
        },
        data: { consumed_at: new Date(nowMs), completed_intent_id: intentId },
      }),
    );
  }

  /** Invalidate after the last permitted failed claim or an attack signal. */
  async failClaim(linkId: string, nowMs: number): Promise<void> {
    const { claimAttempts } = this.limits;
    try {
      await this.db.bff_ceremony_links.updateMany({
        where: {
          id: linkId,
          consumed_at: null,
          invalidated_at: null,
          claim_attempts: { gte: claimAttempts },
        },
        data: { invalidated_at: new Date(nowMs) },
      });
    } catch {
      // The attempt counter already bounds further claims.
    }
  }

  async invalidate(linkId: string, nowMs: number): Promise<void> {
    try {
      await this.db.bff_ceremony_links.updateMany({
        where: { id: linkId, consumed_at: null, invalidated_at: null },
        data: { invalidated_at: new Date(nowMs) },
      });
    } catch {
      // Best effort; expiry still bounds the link.
    }
  }

  private async cas(run: () => Promise<{ count: number }>): Promise<boolean> {
    try {
      return (await run()).count === 1;
    } catch {
      throw ceremonyUnavailable();
    }
  }
}
