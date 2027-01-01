/* eslint-disable @typescript-eslint/require-await -- in-memory async stand-ins for Prisma calls */
import { Prisma } from '@prisma/client';

/**
 * Feature 93 spec fixture: an in-memory transaction client covering the
 * models the lifecycle services touch. Test-only; imported by *.spec.ts.
 */
export const SUB_ID = '11111111-1111-4111-8111-111111111111';
export const TENANT = '22222222-2222-4222-8222-222222222222';
export const NOW = new Date('2027-01-31T00:00:00Z');

export function makeSubscription(over: Record<string, unknown> = {}) {
  return {
    id: SUB_ID,
    tenant_id: TENANT,
    status: 'active',
    version: 3,
    current_period_start: new Date('2026-12-31T00:00:00Z'),
    current_period_end: new Date('2027-01-31T00:00:00Z'),
    cancel_at_period_end: false,
    plan_id: null,
    ...over,
  };
}

export function makeTx(sub = makeSubscription()) {
  const terms: Record<string, unknown>[] = [];
  const intents: Record<string, unknown>[] = [];
  const state = { sub: { ...sub } };
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([
      {
        now: NOW,
        allowed: true,
        factor_id: 'factor-1',
        elevated_at: NOW,
        principal_epoch: 0,
      },
    ]),
    tenant_subscription: {
      findUnique: jest.fn(async () => ({ ...state.sub })),
      findFirst: jest.fn(async ({ where }: { where: { tenant_id?: string } }) =>
        // Like Prisma: an absent tenant predicate matches every row.
        where.tenant_id === undefined || where.tenant_id === state.sub.tenant_id
          ? { ...state.sub }
          : null,
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { version: number };
          data: Record<string, unknown>;
        }) => {
          if (where.version !== state.sub.version) return { count: 0 };
          const { version: _v, ...rest } = data;
          state.sub = {
            ...state.sub,
            ...rest,
            version: state.sub.version + 1,
          };
          return { count: 1 };
        },
      ),
    },
    subscription_terms: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const or = where.OR as Array<Record<string, unknown>> | undefined;
          const match = terms.filter((t) =>
            or
              ? or.some((c) => Object.entries(c).every(([k, v]) => t[k] === v))
              : true,
          );
          return (
            match.sort(
              (a, b) => (b.term_no as number) - (a.term_no as number),
            )[0] ?? null
          );
        },
      ),
      findFirstOrThrow: jest.fn(async ({ where }: { where: { id: string } }) =>
        terms.find((t) => t.id === where.id),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `term-${terms.length + 1}`,
          ...data,
          amount: new Prisma.Decimal(data.amount as Prisma.Decimal),
        };
        terms.push(row);
        return row;
      }),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    collection_intents: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          intents.find((i) =>
            where.term_id ? i.term_id === where.term_id : i.id === where.id,
          ) ?? null,
      ),
      findFirstOrThrow: jest.fn(async ({ where }: { where: { id: string } }) =>
        intents.find((i) => i.id === where.id),
      ),
      findMany: jest.fn(async () => intents),
      count: jest.fn(
        async () => intents.filter((i) => i.status === 'indeterminate').length,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          id: `intent-${intents.length + 1}`,
          version: 1,
          evidence_ref: null,
          provider_ref: null,
          ...data,
        };
        intents.push(row);
        return row;
      }),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const row = intents.find((i) => i.id === where.id)!;
          const { version: _v, ...rest } = data;
          Object.assign(row, rest, { version: (row.version as number) + 1 });
          return { count: 1 };
        },
      ),
    },
    subscription_transitions: {
      create: jest.fn(async () => ({})),
      findFirst: jest.fn(async () => null),
    },
    subscription_policies: { findMany: jest.fn(async () => []) },
    subscription_cancellations: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'cancel-1',
        ...data,
      })),
    },
    subscription_reactivations: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async () => ({})),
    },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return { tx, prisma, audit, terms, intents, state };
}
