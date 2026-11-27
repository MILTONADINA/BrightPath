import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ceremonyUnavailable } from './auth-abuse-budget.service';
import type { CeremonyPurpose } from './ceremony-lifetimes.config';

export interface CeremonyRow {
  id: string;
  subject_user_id: string;
  claim_intent_id: string | null;
  claimed_at: Date | null;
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
    await this.q(Prisma.sql`
      UPDATE public.auth_ceremonies SET outcome = 'superseded'
       WHERE subject_user_id = ${input.subjectUserId}::uuid
         AND purpose = ${input.purpose}
         AND outcome = 'pending' AND claimed_at IS NULL`);
    const rows = await this.q<{ expires_at: Date }>(Prisma.sql`
      INSERT INTO public.auth_ceremonies
        (purpose, subject_user_id, token_hash, origin, expires_at)
      VALUES (${input.purpose}, ${input.subjectUserId}::uuid, ${input.tokenHash},
              ${input.origin},
              clock_timestamp() + make_interval(secs => ${input.ttlSeconds}))
      RETURNING expires_at`);
    if (rows.length !== 1) throw ceremonyUnavailable();
    return rows[0].expires_at;
  }

  /** Reads an artifact by token hash for exact-intent replay only. */
  async find(
    tokenHash: string,
    purpose: CeremonyPurpose,
  ): Promise<CeremonyRow | null> {
    const rows = await this.q<CeremonyRow>(Prisma.sql`
      SELECT id, subject_user_id, claim_intent_id, claimed_at, outcome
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
  }): Promise<CeremonyRow | null> {
    const rows = await this.q<CeremonyRow>(Prisma.sql`
      UPDATE public.auth_ceremonies SET attempt_count = attempt_count + 1
       WHERE token_hash = ${input.tokenHash} AND purpose = ${input.purpose}
         AND origin = ${input.origin} AND outcome = 'pending'
         AND claimed_at IS NULL AND expires_at > clock_timestamp()
         AND attempt_count < ${input.attemptLimit}
      RETURNING id, subject_user_id, claim_intent_id, claimed_at, outcome`);
    return rows[0] ?? null;
  }

  /** CAS claim: exactly one intent wins an artifact. */
  async claim(id: string, intentId: string): Promise<boolean> {
    const rows = await this.q<{ id: string }>(Prisma.sql`
      UPDATE public.auth_ceremonies
         SET claimed_at = clock_timestamp(), claim_intent_id = ${intentId}
       WHERE id = ${id}::uuid AND claimed_at IS NULL AND outcome = 'pending'
      RETURNING id`);
    return rows.length === 1;
  }

  /** Releases a claim after a provider policy rejection so the holder may retry. */
  async release(id: string, intentId: string): Promise<void> {
    await this.q(Prisma.sql`
      UPDATE public.auth_ceremonies SET claimed_at = NULL, claim_intent_id = NULL
       WHERE id = ${id}::uuid AND claim_intent_id = ${intentId}
         AND outcome = 'pending'`);
  }

  /** Marks the outcome of a claimed artifact; only the claiming intent may. */
  async settle(
    id: string,
    intentId: string,
    outcome: 'completed' | 'indeterminate',
    db: Db = this.prisma,
  ): Promise<boolean> {
    const rows = await this.q<{ id: string }>(
      Prisma.sql`
      UPDATE public.auth_ceremonies SET outcome = ${outcome}
       WHERE id = ${id}::uuid AND claim_intent_id = ${intentId}
         AND outcome IN ('pending', 'indeterminate')
      RETURNING id`,
      db,
    );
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
