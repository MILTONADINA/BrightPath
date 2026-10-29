import { ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  PendingMigrationException,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  BffCeremonyPurpose,
  BffSessionCrypto,
} from './bff-session-crypto.helper';

const MIGRATION = '20261018060100_web_ceremony_challenges.sql';
// The 5-argument web_ceremony_claim exists only from this migration.
const CLAIM_MIGRATION = '20261018060200_web_ceremony_claim_attempt_cap.sql';
const FEATURE = 'Web ceremony storage';
const unavailable = () =>
  new ServiceUnavailableException('Web ceremony storage is unavailable');

/** A challenge this caller holds exclusively until it finishes, releases or fails it. */
export interface BffCeremonyClaim {
  id: string;
  claimId: string;
  purpose: BffCeremonyPurpose;
  userId: string;
  mailboxDigest: string;
  attempts: number;
  expiresAt: Date;
}

export interface BffCeremonyIssue {
  purpose: BffCeremonyPurpose;
  userId: string;
  email: string;
  expiresAt: Date;
  windowSeconds: number;
  limit: number;
}

interface ChallengeRow {
  id: string;
  purpose: string;
  user_id: string;
  mailbox_digest: string;
  state: string;
  claim_id: string | null;
  attempts: number;
  expires_at: Date;
}

/**
 * Private custody adapter for identity-ceremony challenges (INV-SEC-030). It
 * derives every digest server-side, never stores or returns a stored token, and
 * answers every refused claim identically (null): the caller learns nothing
 * about whether a token was unknown, expired, consumed, superseded, of another
 * purpose or issued for another origin. Never serialize its rows to a browser.
 */
export class BffCeremonyStore {
  /** `origin` is the exact configured portal origin: issuance records it and a claim must match it. */
  constructor(
    private readonly db: Pick<PrismaService, '$queryRaw'>,
    private readonly crypto: BffSessionCrypto,
    private readonly origin: string,
    /** The attempt cap the claim routine enforces when it reclaims an abandoned claim. */
    private readonly claimAttempts: number,
  ) {}

  /**
   * A missing migration stays an actionable 503 (requireAppliedSchema, applied
   * at each call site so the dependency on the pending routines is the canonical
   * fail-closed boundary). Any other database error may include query
   * arguments, so its details are never exposed.
   */
  private async guard<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof PendingMigrationException) throw error;
      throw unavailable();
    }
  }

  private single<T>(rows: T[]): T {
    if (!Array.isArray(rows) || rows.length !== 1) throw unavailable();
    return rows[0];
  }

  /**
   * Issue a new challenge for this account's mailbox. Returns the plaintext
   * token exactly once, for the delivery operation, or null when the user's
   * issuance budget for the window is spent. Earlier still-unused challenges of
   * the same purpose are superseded in the same statement.
   */
  async issue(input: BffCeremonyIssue): Promise<string | null> {
    const { token, digest } = this.crypto.createCeremonyToken(input.purpose);
    const rows = await this.guard(() =>
      requireAppliedSchema(FEATURE, MIGRATION, () =>
        this.db.$queryRaw<Array<{ ok: boolean }>>(Prisma.sql`
          SELECT public.web_ceremony_issue(${randomUUID()}::uuid, ${input.purpose}::text,
            ${input.userId}::uuid, ${this.crypto.mailboxDigest(input.email)}::text,
            ${digest}::text, ${this.origin}::text, ${input.expiresAt}::timestamptz,
            ${input.windowSeconds}::integer, ${input.limit}::integer) AS ok`),
      ),
    );
    const row = this.single(rows);
    if (typeof row.ok !== 'boolean') throw unavailable();
    return row.ok ? token : null;
  }

  /** The single-use compare-and-swap. Null covers every possible refusal. */
  async claim(
    purpose: BffCeremonyPurpose,
    token: string,
  ): Promise<BffCeremonyClaim | null> {
    let digest: string;
    try {
      digest = this.crypto.digestCeremonyToken(purpose, token);
    } catch {
      return null; // Malformed, wrong key version or wrong purpose: no I/O.
    }
    const claimId = randomUUID();
    const rows = await this.guard(() =>
      requireAppliedSchema(FEATURE, CLAIM_MIGRATION, () =>
        this.db.$queryRaw<ChallengeRow[]>(Prisma.sql`
          SELECT * FROM public.web_ceremony_claim(${digest}::text, ${purpose}::text,
            ${this.origin}::text, ${claimId}::uuid, ${this.claimAttempts}::integer)`),
      ),
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const row = this.single(rows);
    if (
      row.state !== 'CLAIMED' ||
      row.claim_id !== claimId ||
      row.purpose !== purpose ||
      !(row.expires_at instanceof Date) ||
      !Number.isSafeInteger(row.attempts)
    )
      throw unavailable();
    return {
      id: row.id,
      claimId,
      purpose,
      userId: row.user_id,
      mailboxDigest: row.mailbox_digest,
      attempts: row.attempts,
      expiresAt: new Date(row.expires_at),
    };
  }

  /** Mailbox binding: the account's CURRENT address must still be the one the link went to. */
  mailboxMatches(claim: BffCeremonyClaim, email: string): boolean {
    return this.crypto.mailboxMatches(claim.mailboxDigest, email);
  }

  /** Give the claim back after a definitive provider rejection; the attempt cap may fail it instead. */
  async release(
    claim: BffCeremonyClaim,
    maxAttempts: number,
  ): Promise<'RELEASED' | 'FAILED' | 'LOST'> {
    const rows = await this.guard(() =>
      requireAppliedSchema(FEATURE, MIGRATION, () =>
        this.db.$queryRaw<Array<{ outcome: string }>>(Prisma.sql`
          SELECT public.web_ceremony_release(${claim.id}::uuid, ${claim.claimId}::uuid,
            ${maxAttempts}::integer) AS outcome`),
      ),
    );
    const { outcome } = this.single(rows);
    if (outcome !== 'RELEASED' && outcome !== 'FAILED' && outcome !== 'LOST')
      throw unavailable();
    return outcome;
  }

  /** Terminal success; also voids every other still-unused link of this user. */
  finish(claim: BffCeremonyClaim): Promise<boolean> {
    return this.acknowledged(() =>
      requireAppliedSchema(FEATURE, MIGRATION, () =>
        this.db.$queryRaw<Array<{ ok: boolean }>>(Prisma.sql`
          SELECT public.web_ceremony_finish(${claim.id}::uuid, ${claim.claimId}::uuid) AS ok`),
      ),
    );
  }

  /** Terminal failure after an ambiguous provider outcome; never replayed. */
  fail(claim: BffCeremonyClaim): Promise<boolean> {
    return this.acknowledged(() =>
      requireAppliedSchema(FEATURE, MIGRATION, () =>
        this.db.$queryRaw<Array<{ ok: boolean }>>(Prisma.sql`
          SELECT public.web_ceremony_fail(${claim.id}::uuid, ${claim.claimId}::uuid) AS ok`),
      ),
    );
  }

  /** Count one password-verification attempt before the provider is asked. */
  beginVerification(
    userId: string,
    windowSeconds: number,
    limit: number,
  ): Promise<boolean> {
    return this.acknowledged(() =>
      requireAppliedSchema(FEATURE, MIGRATION, () =>
        this.db.$queryRaw<Array<{ ok: boolean }>>(Prisma.sql`
          SELECT public.web_ceremony_verification_begin(${userId}::uuid,
            ${windowSeconds}::integer, ${limit}::integer) AS ok`),
      ),
    );
  }

  async verificationSucceeded(userId: string): Promise<void> {
    await this.guard(() =>
      requireAppliedSchema(FEATURE, MIGRATION, () =>
        this.db.$queryRaw(
          Prisma.sql`SELECT public.web_ceremony_verification_reset(${userId}::uuid)`,
        ),
      ),
    );
  }

  private async acknowledged(
    run: () => Promise<Array<{ ok: boolean }>>,
  ): Promise<boolean> {
    const row = this.single(await this.guard(run));
    if (typeof row.ok !== 'boolean') throw unavailable();
    return row.ok;
  }
}

/** The contract the ceremonies depend on; the class above is its only production implementation. */
export type CeremonyChallengeStore = Pick<
  BffCeremonyStore,
  | 'issue'
  | 'claim'
  | 'mailboxMatches'
  | 'release'
  | 'finish'
  | 'fail'
  | 'beginVerification'
  | 'verificationSucceeded'
>;
