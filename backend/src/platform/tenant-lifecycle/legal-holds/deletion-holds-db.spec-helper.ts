/**
 * Test-only: an in-memory privacy_legal_holds register beside the feature 36
 * deletion tables. The register applies `select` and `orderBy`, and refuses a
 * filter it does not understand, so a changed query cannot pass by being
 * ignored. The real-database proof is deletion-holds.repo-contract.test.ts.
 */
import { DeletionPlanService } from '../deletion-plan.service';
import {
  DeletionExecutionNotAdmitted,
  NoCounselRetentionPolicy,
  type DeletionLegalHoldPort,
  type DeletionRetentionPolicy,
  type DeletionStoreEffect,
  type DeletionStoreResult,
} from '../deletion-plan.ports';
import { makeTable, serialPrisma } from '../testing/claims-db.fixture';
import { PrivacyRegisterLegalHolds } from './privacy-register-legal-holds';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '33333333-3333-4333-8333-333333333333';
export const ACTOR = '22222222-2222-4222-8222-222222222222';
export const HOLD = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const LATER_HOLD = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const NOW = new Date('2026-12-22T12:00:00Z');

/** Register content that must never leave the database. */
export const SECRET = {
  ground: 'GROUND-court-order-771',
  authority: 'AUTHORITY-high-court',
  subject_ref: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
};

const purge = {
  action: 'purge' as const,
  immutable_history: false,
  irreversible_omission: null,
};

/** A counsel row that WOULD purge, so a hold has something to stop. */
export const POLICY: DeletionRetentionPolicy = {
  policy_ref: 'counsel-matrix-test',
  version: 'v1',
  jurisdiction: 'KE',
  classes: [
    { ...purge, data_class: 'operational', store: 'database' },
    { ...purge, data_class: 'operational', store: 'storage' },
    {
      ...purge,
      data_class: 'financial',
      store: 'database',
      immutable_history: true,
    },
  ],
};

export interface HoldRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  subject_ref: string;
  ground: string;
  authority: string;
  expires_at: Date | null;
  released_at: Date | null;
  created_at: Date;
}

export const holdRow = (over: Partial<HoldRow> = {}): HoldRow => ({
  id: HOLD,
  tenant_id: TENANT,
  organization_id: '44444444-4444-4444-8444-444444444444',
  ...SECRET,
  expires_at: null,
  released_at: null,
  created_at: new Date('2026-12-01T00:00:00Z'),
  ...over,
});

type Where = Record<string, unknown>;
export interface HoldQuery {
  where: Where;
  select?: Record<string, boolean>;
  orderBy?: Array<Record<string, 'asc' | 'desc'>>;
}

function matches(row: HoldRow, where: Where): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((arm) => matches(row, arm));
    const value = row[key as keyof HoldRow];
    if (cond !== null && typeof cond === 'object') {
      const [op, bound, ...more] = Object.entries(cond).flat() as unknown[];
      if (!(bound instanceof Date) || more.length > 0)
        throw new Error(`unsupported register filter on ${key}`);
      if (op !== 'gt' && op !== 'gte')
        throw new Error(`unsupported register filter on ${key}`);
      if (!(value instanceof Date)) return false;
      return op === 'gt' ? value > bound : value >= bound;
    }
    return value === cond;
  });
}

/** Ids are text and timestamps sort by their ISO form. */
const sortKey = (value: string | Date | null): string =>
  value instanceof Date ? value.toISOString() : (value ?? '');

export function makeRegister() {
  const rows: HoldRow[] = [];
  const findFirst = jest.fn(({ where, select, orderBy }: HoldQuery) => {
    const hits = rows.filter((row) => matches(row, where));
    hits.sort((a, b) => {
      for (const clause of orderBy ?? []) {
        const [[key, direction]] = Object.entries(clause);
        const left = sortKey(a[key as keyof HoldRow]);
        const right = sortKey(b[key as keyof HoldRow]);
        if (left !== right)
          return left < right === (direction === 'asc') ? -1 : 1;
      }
      return 0;
    });
    const [first] = hits;
    if (!first) return Promise.resolve(null);
    if (!select) return Promise.resolve({ ...first });
    return Promise.resolve(
      Object.fromEntries(
        Object.keys(select).map((key) => [key, first[key as keyof HoldRow]]),
      ),
    );
  });
  return { rows, findFirst };
}

export function makeDb() {
  const register = makeRegister();
  const plans = makeTable([
    {
      name: 'tenant_deletion_plans_tenant_intent_key',
      key: (r) => `${String(r.tenant_id)}|${String(r.intent_id)}`,
    },
  ]);
  const items = makeTable([], { last_attempt_at: null });
  const runs = makeTable();
  const tombstones = makeTable();
  const audits = makeTable();
  const prisma = serialPrisma({
    tenants: {
      findUnique: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id === TENANT ? { id: TENANT, country_code: 'ke' } : null,
        ),
      ),
    },
    tenant_deletion_plans: {
      ...plans,
      findFirst: jest.fn(async (args: { where: Where }) => {
        const plan = await plans.findFirst(args);
        return plan
          ? {
              ...plan,
              items: items.rows
                .filter((item) => item.plan_id === plan.id)
                .map((item) => ({ ...item })),
            }
          : null;
      }),
    },
    tenant_deletion_plan_items: items,
    tenant_deletion_plan_runs: runs,
    tenant_deletion_tombstones: tombstones,
    audit_logs: audits,
    privacy_legal_holds: register,
    $executeRaw: jest.fn(() => Promise.resolve(1)),
  });
  return { prisma, register, plans, items, tombstones, audits };
}

export class RecordingExecutor {
  calls: DeletionStoreEffect[] = [];
  results: DeletionStoreResult[] = [];
  apply(effect: DeletionStoreEffect): Promise<DeletionStoreResult> {
    this.calls.push(effect);
    return Promise.resolve(this.results.shift() ?? 'purged');
  }
}

/** The real service over the real adapter; only test doubles around them. */
export function makeService(
  db: ReturnType<typeof makeDb>,
  opts: {
    policy?: DeletionRetentionPolicy | null;
    admitted?: boolean;
    executor?: RecordingExecutor;
    holds?: DeletionLegalHoldPort;
  } = {},
) {
  const policy = opts.policy === undefined ? POLICY : opts.policy;
  return new DeletionPlanService(
    db.prisma,
    policy
      ? { read: () => Promise.resolve(policy) }
      : new NoCounselRetentionPolicy(),
    opts.holds ?? new PrivacyRegisterLegalHolds(db.prisma),
    opts.admitted
      ? { isAdmitted: () => true }
      : new DeletionExecutionNotAdmitted(),
    opts.executor ?? new RecordingExecutor(),
  );
}
