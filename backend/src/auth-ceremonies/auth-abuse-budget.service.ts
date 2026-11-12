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

/**
 * FR-002 / FR-012 / BP-BLUEPRINT-0113: durable, cross-instance abuse budgets.
 *
 * Each charge is one atomic `INSERT .. ON CONFLICT DO UPDATE .. RETURNING` on
 * `auth_abuse_budgets`, so two instances can never both observe the last slot.
 * Budgets hold counters only: no account is disabled or locked, so naming a
 * victim identifier exhausts that identifier's ceremony budget and nothing
 * else (the school is never locked out). A store failure is degraded, never
 * open: the ceremony answers a generic unavailable outcome.
 */
@Injectable()
export class AuthAbuseBudgetService {
  constructor(private readonly prisma: PrismaService) {}

  /** Charges every budget; returns false if ANY is exhausted. All charges count. */
  async charge(
    config: Pick<CeremonyConfig, 'hashKey'>,
    charges: readonly BudgetCharge[],
  ): Promise<boolean> {
    let allowed = true;
    for (const charge of charges) {
      const count = await this.increment(config, charge);
      if (count > charge.limit) allowed = false;
    }
    return allowed;
  }

  private async increment(
    config: Pick<CeremonyConfig, 'hashKey'>,
    charge: BudgetCharge,
  ): Promise<number> {
    const budgetKey = keyedHash(
      config.hashKey,
      `budget:${charge.scope}`,
      charge.subject,
    );
    const w = charge.windowSeconds;
    try {
      const rows = await this.prisma.$queryRaw<Array<{ count: number }>>(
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
          RETURNING count`,
      );
      const count = Number(rows?.[0]?.count);
      if (!Number.isSafeInteger(count) || count < 1) throw new Error('budget');
      return count;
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
