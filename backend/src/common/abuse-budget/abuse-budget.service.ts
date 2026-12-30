import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ProductionSignalService } from '../../audit/production-signal.service';
import {
  ABUSE_BUDGET_CONFIG,
  ABUSE_BUDGET_CONFIG_TOKEN,
  type AbuseBudgetConfig,
} from './abuse-budget.config';
import {
  budgetKeyHash,
  budgetVerdict,
  degradedVerdict,
  planBudgetChecks,
  windowStart,
  type BudgetCheck,
  type BudgetRequest,
  type BudgetVerdict,
} from './abuse-budget-policy.helper';

class BudgetDenied extends Error {
  constructor(readonly reserved: boolean[]) {
    super('budget denied');
  }
}

const MAX_DEGRADED_ENTRIES = 10_000;

/**
 * Feature 55 FR-006 / FR-007 - durable, atomic, layered abuse budgets.
 *
 * Each reservation is ONE conditional upsert on `abuse_budget_counters`
 * (`count + cost <= limit` in the ON CONFLICT predicate), so concurrent
 * instances cannot overshoot and the counters survive restarts. All deny
 * checks reserve inside one transaction: if any is exhausted the transaction
 * rolls back and no dimension is charged. If the store is unavailable the
 * request falls back to a conservative per-origin cap (never unlimited).
 */
@Injectable()
export class AbuseBudgetService {
  private readonly logger = new Logger(AbuseBudgetService.name);
  private readonly degraded = new Map<
    string,
    { start: number; count: number }
  >();
  private readonly config: AbuseBudgetConfig;

  constructor(
    private readonly prisma: PrismaService,
    private readonly signals: ProductionSignalService,
    @Optional() @Inject(ABUSE_BUDGET_CONFIG_TOKEN) config?: AbuseBudgetConfig,
  ) {
    this.config = config ?? ABUSE_BUDGET_CONFIG;
  }

  async reserve(
    request: BudgetRequest,
    nowMs = Date.now(),
  ): Promise<BudgetVerdict> {
    const checks = planBudgetChecks(this.config, request, nowMs);
    const operationClass =
      this.config.operations[request.operation]?.operationClass ?? 'public';
    if (checks.length === 0) return budgetVerdict(this.config, [], []);
    const cost = Math.max(1, Math.floor(request.cost ?? 1));
    let reserved: boolean[];
    try {
      reserved = await this.prisma.$transaction(async (tx) => {
        const results: boolean[] = [];
        for (const check of checks) {
          const ok = await this.reserveOne(tx, check, cost);
          results.push(ok);
          if (!ok && check.effect === 'deny') throw new BudgetDenied(results);
        }
        return results;
      });
    } catch (error) {
      if (error instanceof BudgetDenied) {
        reserved = error.reserved;
      } else {
        this.logger.warn('abuse budget store unavailable; degraded origin cap');
        this.signals.record('quota_store_error_total');
        return this.degradedReserve(request, nowMs);
      }
    }
    const verdict = budgetVerdict(
      this.config,
      checks.slice(0, reserved.length),
      reserved,
    );
    if (!verdict.allowed && verdict.deniedDimension) {
      this.signals.record('abuse_budget_denied_total', {
        operation_class: operationClass,
        dimension: verdict.deniedDimension,
      });
    } else if (verdict.suppressAmplification) {
      this.signals.record('abuse_budget_amplification_suppressed_total', {
        operation_class: operationClass,
      });
    }
    return verdict;
  }

  /**
   * Hands back one reservation made by {@link reserve} for the same request
   * and clock (CTO-LOGIN-BUDGET-001: a successful sign-in never consumes a
   * budget). Floored at zero; a store failure is logged and leaves the count
   * over-charged, never changes the caller's answer.
   */
  async release(request: BudgetRequest, nowMs: number): Promise<void> {
    const cost = Math.max(1, Math.floor(request.cost ?? 1));
    try {
      for (const check of planBudgetChecks(this.config, request, nowMs)) {
        await this.prisma.$executeRaw(Prisma.sql`
          UPDATE public.abuse_budget_counters
          SET count = GREATEST(count - ${cost}, 0)
          WHERE key_hash = ${check.keyHash}
            AND window_start = ${new Date(check.windowStartMs)}`);
      }
    } catch {
      this.logger.warn('abuse budget give-back failed');
    }
  }

  private async reserveOne(
    tx: Prisma.TransactionClient,
    check: BudgetCheck,
    cost: number, // justified: integer rate-limit budget units (abuse_budget_counters.count Int)
  ): Promise<boolean> {
    if (cost > check.limit) return false;
    const start = new Date(check.windowStartMs);
    const expires = new Date(check.windowStartMs + check.windowSeconds * 1000);
    const rows = await tx.$queryRaw<{ count: number }[]>(Prisma.sql`
      INSERT INTO public.abuse_budget_counters
        (key_hash, window_start, count, expires_at, tenant_id)
      VALUES (${check.keyHash}, ${start}, ${cost}, ${expires}, ${check.tenantId}::uuid)
      ON CONFLICT (key_hash, window_start) DO UPDATE
        SET count = public.abuse_budget_counters.count + EXCLUDED.count
        WHERE public.abuse_budget_counters.count + EXCLUDED.count <= ${check.limit}
      RETURNING count`);
    return rows.length === 1;
  }

  private degradedReserve(
    request: BudgetRequest,
    nowMs: number,
  ): BudgetVerdict {
    // FR-007: an authenticated caller is capped per principal even when
    // degraded, so one school NAT never shares a single fallback cap.
    const key = request.principalId
      ? budgetKeyHash(request.operation, 'principal', [request.principalId])
      : budgetKeyHash(request.operation, 'origin', [request.origin]);
    const start = windowStart(nowMs, 60);
    const entry = this.degraded.get(key);
    const count = entry && entry.start === start ? entry.count + 1 : 1;
    if (!entry && this.degraded.size >= MAX_DEGRADED_ENTRIES)
      this.degraded.clear();
    this.degraded.set(key, { start, count });
    return degradedVerdict(this.config, count);
  }
}
