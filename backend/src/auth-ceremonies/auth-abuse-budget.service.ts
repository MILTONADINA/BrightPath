import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { keyedHash } from './ceremony-hash.helper';
import type { CeremonyConfig } from './ceremony-lifetimes.config';

export interface BudgetCharge {
  /** Domain label, e.g. 'recovery:account', 'recovery:source', 'recovery:global'. */
  scope: string;
  /** Clear identifier; hashed before it reaches storage. Empty for global. */
  subject: string;
  limit: number;
  windowSeconds: number;
}

/** One counter hit that can be handed back (its exact window row). */
export interface BudgetTicket {
  readonly budgetKey: string;
  readonly windowStart: Date;
}

export interface ChargeOutcome {
  readonly allowed: boolean;
  /** True seconds left on the counter that refused; null when allowed. */
  readonly retryAfterSeconds: number | null;
  /** Index of the refusing charge; null when allowed. */
  readonly refusedAt: number | null;
  /** Hits that stayed charged and may be handed back (never the refused one). */
  readonly tickets: readonly BudgetTicket[];
}

interface Hit {
  count: number;
  ticket: BudgetTicket;
  retryAfterSeconds: number;
}

/**
 * FR-002 / FR-012 / BP-BLUEPRINT-0113: durable, cross-instance abuse budgets.
 *
 * Each charge is one atomic `INSERT .. ON CONFLICT DO UPDATE .. RETURNING` on
 * `auth_abuse_budgets`, so two instances can never both observe the last slot.
 * Budgets hold counters only: no account is disabled or locked. Charges are
 * made NARROW TO WIDE and stop at the first exhausted one (INV-SEC-123), so an
 * attempt a narrow budget refused never spends a wider, shared one: naming a
 * victim identifier exhausts only the (identifier, source) budget of the
 * caller. A store failure is degraded, never open: the ceremony answers a
 * generic unavailable outcome.
 */
@Injectable()
export class AuthAbuseBudgetService {
  constructor(private readonly prisma: PrismaService) {}

  /** Charges narrow to wide; false at the first exhausted budget. */
  async charge(
    config: Pick<CeremonyConfig, 'hashKey'>,
    charges: readonly BudgetCharge[],
  ): Promise<boolean> {
    return (await this.chargeOrdered(config, charges)).allowed;
  }

  /** As {@link charge}, with the true Retry-After and the hits to give back. */
  async chargeOrdered(
    config: Pick<CeremonyConfig, 'hashKey'>,
    charges: readonly BudgetCharge[],
  ): Promise<ChargeOutcome> {
    const tickets: BudgetTicket[] = [];
    for (const [index, charge] of charges.entries()) {
      const hit = await this.increment(config, charge);
      if (hit.count > charge.limit) {
        return {
          allowed: false,
          retryAfterSeconds: hit.retryAfterSeconds,
          refusedAt: index,
          tickets,
        };
      }
      tickets.push(hit.ticket);
    }
    return { allowed: true, retryAfterSeconds: null, refusedAt: null, tickets };
  }

  /** Hands hits back (count floored at 0; an emptied row is removed). */
  async release(tickets: readonly BudgetTicket[]): Promise<void> {
    for (const ticket of tickets) {
      try {
        await this.prisma.$executeRaw(
          Prisma.sql`
          WITH dec AS (
            UPDATE public.auth_abuse_budgets
            SET count = count - 1
            WHERE budget_key = ${ticket.budgetKey}
              AND window_start = ${ticket.windowStart}
              AND count > 1
            RETURNING 1
          )
          DELETE FROM public.auth_abuse_budgets
          WHERE budget_key = ${ticket.budgetKey}
            AND window_start = ${ticket.windowStart}
            AND count = 1`,
        );
      } catch {
        throw ceremonyUnavailable();
      }
    }
  }

  private async increment(
    config: Pick<CeremonyConfig, 'hashKey'>,
    charge: BudgetCharge,
  ): Promise<Hit> {
    const budgetKey = keyedHash(
      config.hashKey,
      `budget:${charge.scope}`,
      charge.subject,
    );
    const w = charge.windowSeconds;
    try {
      const rows = await this.prisma.$queryRaw<
        Array<{
          count: number;
          window_start?: Date;
          retry_after_seconds?: number;
        }>
      >(
        Prisma.sql`
          INSERT INTO public.auth_abuse_budgets
            (budget_key, scope, window_start, expires_at, count)
          VALUES (
            ${budgetKey},
            ${charge.scope},
            to_timestamp(floor(extract(epoch FROM clock_timestamp()) / ${w}) * ${w}),
            to_timestamp(floor(extract(epoch FROM clock_timestamp()) / ${w}) * ${w} + ${w}),
            1
          )
          ON CONFLICT (budget_key, window_start)
          DO UPDATE SET count = public.auth_abuse_budgets.count + 1
          RETURNING count, window_start,
            GREATEST(1, ceil(extract(epoch FROM (expires_at - clock_timestamp()))))::int
              AS retry_after_seconds`,
      );
      const row = rows?.[0];
      const count = Number(row?.count);
      if (!Number.isSafeInteger(count) || count < 1) throw new Error('budget');
      const left = Number(row?.retry_after_seconds);
      return {
        count,
        ticket: { budgetKey, windowStart: new Date(row?.window_start ?? 0) },
        retryAfterSeconds: Number.isSafeInteger(left) && left > 0 ? left : w,
      };
    } catch {
      throw ceremonyUnavailable();
    }
  }
}

export function ceremonyUnavailable(): DomainException {
  return new DomainException(
    ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
    'This ceremony is temporarily unavailable. Try again later.',
  );
}

export function ceremonyBudgetExhausted(): DomainException {
  return new DomainException(
    ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED,
    'Too many requests. Try again later.',
  );
}
