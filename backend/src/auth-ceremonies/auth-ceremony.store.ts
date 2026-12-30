import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ceremonyUnavailable } from './auth-abuse-budget.service';
import type { CeremonyPurpose } from './ceremony-lifetimes.config';

export interface CeremonyRow {
  id: string;
  subject_user_id: string;
  claim_intent_id: string | null;
  claimed_at: Date | null;
  attempt_count: number;
  lease_expired: boolean;
  outcome: string;
}

type Db = Pick<PrismaService, '$queryRaw'>;

/**
 * Durable single-use ceremony artifacts (`auth_ceremonies`, closed control-plane
 * class: pre-principal, no client grant). Only a keyed hash of the token is
 * stored. Every state change is a compare-and-swap UPDATE .. RETURNING, so two
 * instances racing the same artifact produce exactly one winner (FR-015,
 * INV-CONC-008).
 */
@Injectable()
export class AuthCeremonyStore {
  constructor(private readonly prisma: PrismaService) {}

  private async q<T>(sql: Prisma.Sql, db: Db = this.prisma): Promise<T[]> {
    try {
      const rows = await db.$queryRaw<T[]>(sql);
      return Array.isArray(rows) ? rows : [];
    } catch {
      throw ceremonyUnavailable();
    }
  }

  /** Issues one artifact and supersedes every earlier pending one for the subject+purpose. */
  async issue(input: {
    purpose: CeremonyPurpose;
    subjectUserId: string;
    tokenHash: string;
    origin: string;
    ttlSeconds: number;
  }): Promise<Date> {
    return this.prisma.$transaction(async (tx) => {
      await this.lock(input.subjectUserId, input.purpose, tx);
      await this.q(
        Prisma.sql`
      UPDATE public.auth_ceremonies SET outcome = 'superseded'
       WHERE subject_user_id = ${input.subjectUserId}::uuid
         AND purpose = ${input.purpose}
         AND outcome = 'pending' AND claimed_at IS NULL`,
        tx,
      );
      const rows = await this.q<{ expires_at: Date }>(
        Prisma.sql`
      INSERT INTO public.auth_ceremonies
        (purpose, subject_user_id, token_hash, origin, expires_at)
      VALUES (${input.purpose}, ${input.subjectUserId}::uuid, ${input.tokenHash},
              ${input.origin},
              clock_timestamp() + make_interval(secs => ${input.ttlSeconds}))
      RETURNING expires_at`,
        tx,
      );
      if (rows.length !== 1) throw ceremonyUnavailable();
      return rows[0].expires_at;
    });
  }

  /** Reads an artifact by token hash for exact-intent replay only. */
  async find(
    tokenHash: string,
    purpose: CeremonyPurpose,
  ): Promise<CeremonyRow | null> {
    const rows = await this.q<CeremonyRow>(Prisma.sql`
      SELECT id, subject_user_id, claim_intent_id, claimed_at, outcome, attempt_count,
        claimed_at + interval '30 seconds' <= clock_timestamp() AS lease_expired
        FROM public.auth_ceremonies
       WHERE token_hash = ${tokenHash} AND purpose = ${purpose}
       LIMIT 1`);
    return rows[0] ?? null;
  }

  /**
   * Spends one claim attempt on a live, unclaimed, origin-bound artifact.
   * Returns null for an unknown, expired, swapped-origin, used or exhausted one.
   */
  async attempt(input: {
    tokenHash: string;
    purpose: CeremonyPurpose;
    origin: string;
    attemptLimit: number;
    intentId?: string;
  }): Promise<CeremonyRow | null> {
    if (input.intentId) {
      const intentId = input.intentId;
      return this.prisma.$transaction(async (tx) => {
        const [target] = await this.q<{ subject_user_id: string }>(
          Prisma.sql`
          SELECT subject_user_id FROM public.auth_ceremonies
          WHERE token_hash = ${input.tokenHash} AND purpose = ${input.purpose} LIMIT 1`,
          tx,
        );
        if (!target) return null;
        await this.lock(target.subject_user_id, input.purpose, tx);
        const row = await this.attemptLocked(input, tx);
        if (row && !(await this.claimLocked(row.id, intentId, tx))) {
          throw new DomainException(
            ErrorCode.AUTH_CEREMONY_CONFLICT,
            'Another completion of this link is in progress.',
          );
        }
        return row
          ? { ...row, claim_intent_id: intentId, lease_expired: false }
          : null;
      });
    }
    return this.attemptLocked(input, this.prisma);
  }

  private async attemptLocked(
    input: {
      tokenHash: string;
      purpose: CeremonyPurpose;
      origin: string;
      attemptLimit: number;
    },
    db: Db,
  ): Promise<CeremonyRow | null> {
    const rows = await this.q<CeremonyRow>(
      Prisma.sql`
      UPDATE public.auth_ceremonies SET attempt_count = attempt_count + 1
       WHERE token_hash = ${input.tokenHash} AND purpose = ${input.purpose}
         AND origin = ${input.origin} AND outcome = 'pending'
         AND (claimed_at IS NULL OR claimed_at + interval '30 seconds' <= clock_timestamp())
         AND expires_at > clock_timestamp()
         AND attempt_count < ${input.attemptLimit}
      RETURNING id, subject_user_id, claim_intent_id, claimed_at, outcome, attempt_count`,
      db,
    );
    return rows[0] ?? null;
  }

  private async lock(subject: string, purpose: string, db: Db): Promise<void> {
    await this.q(
      Prisma.sql`
      SELECT pg_advisory_xact_lock(hashtextextended(${`auth-ceremony:${subject}:${purpose}`}::text, 0))`,
      db,
    );
  }

  /** INV-SEC-165: account-purpose exclusion and the artifact CAS commit together. */
  async claim(id: string, intentId: string): Promise<boolean> {
    return this.prisma.$transaction((tx) =>
      this.claimLocked(id, intentId, tx, true),
    );
  }

  private async claimLocked(
    id: string,
    intentId: string,
    tx: Db,
    spendAttempt = false,
  ): Promise<boolean> {
    const [target] = await this.q<{ subject_user_id: string; purpose: string }>(
      Prisma.sql`SELECT subject_user_id, purpose FROM public.auth_ceremonies
          WHERE id = ${id}::uuid LIMIT 1`,
      tx,
    );
    if (!target) return false;
    await this.lock(target.subject_user_id, target.purpose, tx);
    const rows = await this.q<{ id: string }>(
      Prisma.sql`
      UPDATE public.auth_ceremonies AS candidate
         SET claimed_at = clock_timestamp(), claim_intent_id = ${intentId},
             attempt_count = attempt_count + ${spendAttempt ? 1 : 0}
       WHERE id = ${id}::uuid AND outcome = 'pending'
         AND (claimed_at IS NULL OR claimed_at + interval '30 seconds' <= clock_timestamp())
         AND expires_at > clock_timestamp()
         AND NOT EXISTS (
           SELECT 1 FROM public.auth_ceremonies sibling
           WHERE sibling.subject_user_id = candidate.subject_user_id
             AND sibling.purpose = candidate.purpose AND sibling.id <> candidate.id
             AND sibling.claimed_at IS NOT NULL
             AND (sibling.outcome = 'indeterminate'
               OR (sibling.outcome = 'pending'
                 AND sibling.claimed_at + interval '30 seconds' > clock_timestamp())
               OR (sibling.outcome = 'completed'
                 AND sibling.claimed_at >= candidate.created_at))
         )
      RETURNING id`,
      tx,
    );
    return rows.length === 1;
  }

  /** Reconcile an ambiguous result once; pending work is never re-entered. */
  async resume(
    id: string,
    intentId: string,
    generation: number,
  ): Promise<CeremonyRow | null> {
    const rows = await this.q<CeremonyRow>(Prisma.sql`
      UPDATE public.auth_ceremonies SET outcome = 'pending',
        attempt_count = attempt_count + 1, claimed_at = clock_timestamp()
      WHERE id = ${id}::uuid AND claim_intent_id = ${intentId}
        AND attempt_count = ${generation} AND outcome = 'indeterminate'
      RETURNING id, subject_user_id, claim_intent_id, claimed_at, outcome, attempt_count`);
    return rows[0] ?? null;
  }

  /** Releases a claim after a provider policy rejection so the holder may retry. */
  async release(
    id: string,
    intentId: string,
    generation: number,
  ): Promise<'RELEASED' | 'SUPERSEDED'> {
    const rows = await this.q(Prisma.sql`
      UPDATE public.auth_ceremonies SET claimed_at = NULL, claim_intent_id = NULL
       WHERE id = ${id}::uuid AND claim_intent_id = ${intentId}
         AND attempt_count = ${generation}
         AND claimed_at + interval '30 seconds' > clock_timestamp()
         AND outcome = 'pending' RETURNING id`);
    return rows.length === 1 ? 'RELEASED' : 'SUPERSEDED';
  }

  /** Marks the outcome of a claimed artifact; only the claiming intent may. */
  async settle(
    id: string,
    intentId: string,
    outcome: 'completed' | 'indeterminate',
    db: Db = this.prisma,
    generation: number,
  ): Promise<boolean> {
    const rows = await this.q<{ id: string }>(
      Prisma.sql`
      UPDATE public.auth_ceremonies SET outcome = ${outcome}
       WHERE id = ${id}::uuid AND claim_intent_id = ${intentId}
         AND attempt_count = ${generation}
         AND claimed_at + interval '30 seconds' > clock_timestamp()
         AND outcome IN ('pending', 'indeterminate')
      RETURNING id`,
      db,
    );
    if (rows.length === 1 && outcome === 'completed') {
      // Serialize retirement with issuance as well as claims. An issue that
      // raced the provider must be visible before the sibling UPDATE runs.
      await this.q(
        Prisma.sql`
        SELECT pg_advisory_xact_lock(hashtextextended(
          'auth-ceremony:' || subject_user_id::text || ':' || purpose, 0))
        FROM public.auth_ceremonies WHERE id = ${id}::uuid`,
        db,
      );
      await this.q(
        Prisma.sql`
        UPDATE public.auth_ceremonies sibling SET outcome = 'superseded'
        FROM public.auth_ceremonies completed
        WHERE completed.id = ${id}::uuid AND sibling.id <> completed.id
          AND sibling.subject_user_id = completed.subject_user_id
          AND sibling.purpose = completed.purpose AND sibling.outcome = 'pending'`,
        db,
      );
    }
    return rows.length === 1;
  }

  /** Append-only redacted audit fact: no token, mailbox or password material. */
  async event(
    input: {
      ceremonyId: string | null;
      subjectUserId: string | null;
      kind: string;
    },
    db: Db = this.prisma,
  ): Promise<void> {
    await this.q(
      Prisma.sql`
      INSERT INTO public.auth_ceremony_events (ceremony_id, subject_user_id, kind)
      VALUES (${input.ceremonyId}::uuid, ${input.subjectUserId}::uuid, ${input.kind})`,
      db,
    );
  }
}
