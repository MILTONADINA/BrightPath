/**
 * Feature 55 test fixtures (test-only): an in-memory double of the durable
 * `abuse_budget_counters` conditional upsert with transaction rollback, and
 * a guard harness that drives AbuseBudgetGuard through a real
 * AbuseBudgetService with a fake HTTP request/response.
 */
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { ProductionSignalService } from '../../audit/production-signal.service';
import { AbuseBudgetService } from './abuse-budget.service';
import { AbuseBudgetGuard } from './abuse-budget.guard';
import {
  ABUSE_BUDGET_CONFIG,
  type AbuseBudgetConfig,
} from './abuse-budget.config';
import {
  ABUSE_BUDGET_METADATA,
  type AbuseBudgetOptions,
} from './abuse-budget-key.helper';

export const BUDGET_NOW = 1_800_000_000_000;

/** Conditional-upsert double: `count + cost <= limit` or no row returned. */
export function budgetCounterStore() {
  let counters = new Map<string, number>();
  const prisma = {
    // Give-back twin of AbuseBudgetService.release (floored at zero).
    $executeRaw: (sql: { values: unknown[] }) => {
      const [cost, key, start] = sql.values as [number, string, Date];
      const id = `${key}|${start.getTime()}`;
      if (counters.has(id)) {
        counters.set(id, Math.max((counters.get(id) ?? 0) - cost, 0));
      }
      return Promise.resolve(1);
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const snapshot = new Map(counters);
      const tx = {
        $queryRaw: (sql: { values: unknown[] }) => {
          const [key, start, cost, , , limit] = sql.values as [
            string,
            Date,
            number,
            Date,
            string | null,
            number,
          ];
          const id = `${key}|${start.getTime()}`;
          const next = (counters.get(id) ?? 0) + cost;
          if (counters.has(id) && next > limit) return Promise.resolve([]);
          counters.set(id, next);
          return Promise.resolve([{ count: next }]);
        },
      };
      try {
        return await fn(tx);
      } catch (error) {
        counters = snapshot;
        throw error;
      }
    },
  };
  return { prisma, rows: () => counters };
}

export interface FakeHttp {
  ip?: string;
  body?: Record<string, unknown>;
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
  user?: { sub?: string; tenant_id?: string } | null;
}

/** Guard + real budget service over one shared counter store. */
export function budgetGuardHarness(
  config: AbuseBudgetConfig = ABUSE_BUDGET_CONFIG,
  nowMs = BUDGET_NOW,
) {
  const store = budgetCounterStore();
  const signals = new ProductionSignalService();
  const service = new AbuseBudgetService(
    store.prisma as never,
    signals,
    config,
  );
  class FixedClockGuard extends AbuseBudgetGuard {
    protected now(): number {
      return nowMs;
    }
  }
  const guard = new FixedClockGuard(new Reflector(), service, config);

  /** Run the guard for one request; resolves to 'ok' or the error code. */
  async function attempt(
    options: AbuseBudgetOptions,
    http: FakeHttp,
  ): Promise<{ outcome: string; headers: Record<string, string> }> {
    const handler = () => undefined;
    Reflect.defineMetadata(ABUSE_BUDGET_METADATA, options, handler);
    const headers: Record<string, string> = {};
    const req = { ...http };
    const context = {
      getHandler: () => handler,
      getClass: () => class Anonymous {},
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => ({
          setHeader: (name: string, value: string) => {
            headers[name] = value;
          },
        }),
      }),
    } as unknown as ExecutionContext;
    try {
      await guard.canActivate(context);
      return { outcome: 'ok', headers };
    } catch (error) {
      return { outcome: (error as { code?: string }).code ?? 'error', headers };
    }
  }

  return { attempt, service, signals, store };
}
