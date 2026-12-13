import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { linkPurpose, type LinkCeremony } from './ceremony-catalogue';
import { ceremonyDigest, createCeremonyToken } from './ceremony-digest.helper';
import { ceremonyUnavailable } from './ceremony-errors.helper';
import { AuthAbuseBudgetService } from '../../auth-ceremonies/auth-abuse-budget.service';
import { CEREMONY_HASH_KEY_VARIABLE } from '../../auth-ceremonies/ceremony-lifetimes.config';
import {
  linkLifetimeMs,
  type WebCeremonyLimits,
} from './ceremony-limits.config';

/** Most live links retired by one issue when an account is over the live bound. */
const LIVE_LINK_RETIRE_BATCH = 100;

/** In-flight claim lease; longer than the 10000 ms provider timeout. */
const CLAIM_LEASE_MS = 30_000;

type Db = Pick<PrismaService, '$transaction' | 'bff_ceremony_links'>;
type Tx = Prisma.TransactionClient;

export type LinkClaim =
  | {
      readonly outcome: 'CLAIMED';
      readonly linkId: string;
      readonly userId: string;
      readonly generation: number;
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
/** Keyed, durable (account, source) and account-wide issue budgets. */
export interface LinkIssuePairBudget {
  readonly budgets: Pick<AuthAbuseBudgetService, 'charge'>;
  readonly config: { readonly hashKey: Buffer };
}

/**
 * The keyed (account, source) issue budget, or null when
 * AUTH_CEREMONY_HASH_KEY is absent or too short (the strict account-wide
 * limit then applies unchanged). The key is read once; never logged.
 */
export function linkIssueBudget(
  prisma: PrismaService,
  env: Readonly<Record<string, string | undefined>>,
): LinkIssuePairBudget | null {
  const raw = env[CEREMONY_HASH_KEY_VARIABLE];
  if (raw === undefined || !/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  const hashKey = Buffer.from(raw, 'base64url');
  return hashKey.length >= 32
    ? { budgets: new AuthAbuseBudgetService(prisma), config: { hashKey } }
    : null;
}

/** Caller hooks run inside the staff issue transaction (INV-SEC-220). */
export interface StaffIssueHooks {
  admit(tx: Prisma.TransactionClient): Promise<boolean>;
  record(tx: Prisma.TransactionClient, linkId: string): Promise<void>;
}

export class CeremonyLinkStore {
  constructor(
    private readonly db: Db,
    private readonly configured: WebCeremonyLimits | null,
    private readonly pair: LinkIssuePairBudget | null = null,
  ) {}

  private get limits(): WebCeremonyLimits {
    if (!this.configured) throw ceremonyUnavailable();
    return this.configured;
  }

  private static digest(ceremony: LinkCeremony, token: string): string {
    return ceremonyDigest(`link:${linkPurpose(ceremony)}`, token);
  }

  /**
   * INV-SEC-123 (round 1b AE-01) and feature 42 (issue limit 3 per 3600 s per
   * account and purpose): the account-wide limit is EXACTLY the approved
   * issue limit, never a multiple. The (account, requesting source) budget,
   * when a keyed budget is configured, is a sub-limit inside it, so one
   * address cannot spend more than its own share. Even if an outsider uses
   * the whole account allowance, every mail went to the owner's mailbox, a
   * request never retires a live link the owner was already sent, and any of
   * the live links works (below). Without the keyed budget (no
   * AUTH_CEREMONY_HASH_KEY) or without a source (administrator invitations)
   * only the account-wide limit applies.
   */
  private async admitIssue(
    userId: string,
    purpose: string,
    source: string | undefined,
  ): Promise<boolean> {
    if (!this.pair || !source) return true;
    const { issueLimit, issueWindowMs } = this.limits;
    const windowSeconds = Math.max(1, Math.round(issueWindowMs / 1000));
    return this.pair.budgets.charge(this.pair.config, [
      {
        scope: `link-issue:pair:${purpose}`,
        subject: `${userId}\u0000${source}`,
        limit: issueLimit,
        windowSeconds,
      },
      {
        scope: `link-issue:account:${purpose}`,
        subject: userId,
        limit: issueLimit,
        windowSeconds,
      },
    ]);
  }

  /** Returns the plaintext token once, or null when the issue budget is spent. */
  async issue(
    userId: string,
    ceremony: LinkCeremony,
    origin: string,
    nowMs: number,
    source?: string,
  ): Promise<{ token: string; linkId: string } | null> {
    const limits = this.limits;
    const purpose = linkPurpose(ceremony);
    if (!(await this.admitIssue(userId, purpose, source))) return null;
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
        // A new request never retires a live, unexpired link the owner was
        // sent (feature 42 FR-013 gives no one-live-link rule, only the issue
        // limit): at most `issueLimit` links stay live, and only the oldest
        // beyond that bound is retired.
        const live = await tx.bff_ceremony_links.findMany({
          where: {
            user_id: userId,
            purpose,
            consumed_at: null,
            invalidated_at: null,
            expires_at: { gt: now },
          },
          orderBy: { created_at: 'asc' },
          select: { id: true },
          // Bounded read, oldest first: the links that stay live plus one
          // retirement batch. Every issue leaves at most `issueLimit` live
          // links, so a reachable account is read whole. Rows that predate
          // this rule can exceed any configured limit: each issue then
          // retires a full batch while adding one link, so the live count
          // falls to the bound whatever the limit is.
          take: limits.issueLimit - 1 + LIVE_LINK_RETIRE_BATCH,
        });
        const excess = live.length - (limits.issueLimit - 1);
        if (excess > 0) {
          await tx.bff_ceremony_links.updateMany({
            where: { id: { in: live.slice(0, excess).map((l) => l.id) } },
            data: { invalidated_at: now },
          });
        }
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
   * INV-SEC-220: issue ONE link on behalf of staff (owner ruling O10, email
   * off). Inside the same per-(account, purpose) advisory-locked transaction
   * as every other issue: the caller's `admit` hook decides first (its own
   * durable cap, never the anonymous issue count, so an outsider's requests
   * cannot block staff), then every live link of the purpose is retired, one
   * digest-only row is created, and `record` writes the caller's audit fact in
   * that transaction. Returns the plaintext token once, or null when the
   * caller does not admit.
   */
  async issueStaff(
    userId: string,
    ceremony: LinkCeremony,
    origin: string,
    nowMs: number,
    hooks: StaffIssueHooks,
  ): Promise<{ token: string; linkId: string } | null> {
    const limits = this.limits;
    const purpose = linkPurpose(ceremony);
    const now = new Date(nowMs);
    const token = createCeremonyToken();
    try {
      return await this.db.$transaction(async (tx: Tx) => {
        await tx.$executeRaw(Prisma.sql`
          SELECT pg_advisory_xact_lock(hashtextextended(${`ceremony-link:${userId}:${purpose}`}::text, 0))`);
        if (!(await hooks.admit(tx))) return null;
        await tx.bff_ceremony_links.updateMany({
          where: {
            user_id: userId,
            purpose,
            consumed_at: null,
            invalidated_at: null,
            expires_at: { gt: now },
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
        await hooks.record(tx, row.id);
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
    // A holder's overlapping retry is a conflict, never exhaustion.
    if (row.claim_lease_until && row.claim_lease_until.getTime() > nowMs)
      return { outcome: 'INVALID', linkId: row.id, reason: 'CONCURRENT_CLAIM' };
    if (row.claim_attempts >= claimAttempts) {
      await this.invalidate(
        row.id,
        nowMs,
        row.claim_attempts,
        row.claim_intent_id,
      );
      return { outcome: 'INVALID', linkId: row.id, reason: 'CLAIMS_EXHAUSTED' };
    }
    // One in-flight claim: another intent may take over only after the lease.
    const linkId = row.id;
    const userId = row.user_id;
    const issuedAt = row.created_at;
    let siblingBlocked = false;
    const reserved = await this.cas(() =>
      this.db.$transaction(async (tx: Tx) => {
        // INV-SEC-165: reserve across links, not just intents on one link.
        // A consumed sibling closes the gap before retirement finishes.
        await tx.$executeRaw(Prisma.sql`
          SELECT pg_advisory_xact_lock(hashtextextended(${`ceremony-link:${userId}:${purpose}`}::text, 0))`);
        const siblings = await tx.bff_ceremony_links.findMany({
          where: {
            user_id: userId,
            purpose,
            id: { not: linkId },
            OR: [
              { consumed_at: { gte: issuedAt } },
              { consumed_at: null, claim_lease_until: { gt: now } },
            ],
          },
          select: { id: true },
          take: 1,
        });
        if (siblings.length > 0) {
          siblingBlocked = true;
          return { count: 0 };
        }
        return tx.bff_ceremony_links.updateMany({
          where: {
            id: linkId,
            consumed_at: null,
            invalidated_at: null,
            expires_at: { gt: now },
            claim_attempts: row.claim_attempts,
            OR: [
              { claim_intent_id: null },
              { claim_lease_until: { lte: now } },
            ],
          },
          data: {
            claim_attempts: { increment: 1 },
            claim_intent_id: intentId,
            claim_lease_until: new Date(nowMs + CLAIM_LEASE_MS),
          },
        });
      }),
    );
    if (!reserved) {
      if (siblingBlocked)
        return { outcome: 'INVALID', linkId, reason: 'CONCURRENT_CLAIM' };
      return { outcome: 'INVALID', linkId, reason: 'CONCURRENT_CLAIM' };
    }
    return {
      outcome: 'CLAIMED',
      linkId,
      userId,
      generation: row.claim_attempts + 1,
    };
  }

  /** Consume exactly once; a concurrent completion loses. */
  async complete(
    linkId: string,
    intentId: string,
    nowMs: number,
    generation: number,
  ): Promise<boolean> {
    const won = await this.cas(() =>
      this.db.bff_ceremony_links.updateMany({
        where: {
          id: linkId,
          consumed_at: null,
          invalidated_at: null,
          claim_intent_id: intentId,
          claim_attempts: generation,
          claim_lease_until: { gt: new Date(nowMs) },
        },
        data: { consumed_at: new Date(nowMs), completed_intent_id: intentId },
      }),
    );
    if (won) await this.retireSiblings(linkId, nowMs);
    return won;
  }

  /**
   * Several links can now be live at once (a third party's request no longer
   * retires the owner's), so completing one ends every other live link of the
   * account and purpose: an older mailed link cannot reset the password again.
   */
  private async retireSiblings(linkId: string, nowMs: number): Promise<void> {
    try {
      const row = await this.db.bff_ceremony_links.findUnique({
        where: { id: linkId },
        select: { user_id: true, purpose: true },
      });
      if (!row) return;
      await this.db.bff_ceremony_links.updateMany({
        where: {
          user_id: row.user_id,
          purpose: row.purpose,
          id: { not: linkId },
          consumed_at: null,
          invalidated_at: null,
        },
        data: { invalidated_at: new Date(nowMs) },
      });
    } catch {
      throw ceremonyUnavailable();
    }
  }

  /** Invalidate after the last permitted failed claim or an attack signal. */
  async failClaim(
    linkId: string,
    nowMs: number,
    intentId: string,
    generation: number,
  ): Promise<'RELEASED' | 'SUPERSEDED' | 'UNAVAILABLE'> {
    const { claimAttempts } = this.limits;
    try {
      const result = await this.db.bff_ceremony_links.updateMany({
        where: {
          id: linkId,
          consumed_at: null,
          invalidated_at: null,
          claim_intent_id: intentId,
          claim_attempts: generation,
          claim_lease_until: { gt: new Date(nowMs) },
        },
        data:
          generation >= claimAttempts
            ? { invalidated_at: new Date(nowMs) }
            : { claim_lease_until: new Date(nowMs) },
      });
      return result.count === 1 ? 'RELEASED' : 'SUPERSEDED';
    } catch {
      // The attempt counter already bounds further claims.
      return 'UNAVAILABLE';
    }
  }

  async invalidate(
    linkId: string,
    nowMs: number,
    generation?: number,
    intentId?: string | null,
  ): Promise<void> {
    try {
      await this.db.bff_ceremony_links.updateMany({
        where: {
          id: linkId,
          consumed_at: null,
          invalidated_at: null,
          claim_attempts: generation,
          claim_intent_id: intentId,
        },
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
