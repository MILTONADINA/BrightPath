/**
 * In-memory stand-in for the feature 36 g4 tables, for behaviour specs only.
 * - `$transaction` runs callbacks one at a time (the advisory locks serialize
 *   real contenders the same way), so racing promises interleave only at
 *   transaction boundaries.
 * - Partial unique indexes from the migration are enforced and raise Prisma
 *   P2002, exactly like PostgreSQL 23505 through Prisma.
 * - Any model not listed here throws: a test proves a claim or plan never
 *   touches sessions, users, roles, memberships or the tenants row.
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../../prisma/prisma.service';

type Row = Record<string, unknown>;

/** Range predicates compare strings, numbers or dates. */
const rangeKey = (value: unknown) => value as string | number | Date;

function p2002(target: string): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(
    `Unique constraint failed: ${target}`,
    {
      code: 'P2002',
      clientVersion: 'test',
      meta: { target },
    },
  );
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR')
      return (cond as Row[]).some((part) => matches(row, part));
    const value = row[key];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) return (cond.in as unknown[]).includes(value);
      if ('not' in cond) return value !== cond.not;
      if ('gt' in cond)
        return value !== null && rangeKey(value) > rangeKey(cond.gt);
      if ('lte' in cond)
        return value !== null && rangeKey(value) <= rangeKey(cond.lte);
    }
    return value === cond;
  });
}

function applyData(row: Row, data: Row): void {
  for (const [key, value] of Object.entries(data)) {
    if (value && typeof value === 'object' && 'increment' in value) {
      row[key] = ((row[key] ?? 0) as number) + (value.increment as number);
    } else {
      row[key] = value;
    }
  }
}

let seq = 0;
export const nextId = (): string => {
  seq += 1;
  return `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
};

export interface UniqueRule {
  name: string;
  key: (row: Row) => string | null;
}

export function makeTable(rules: UniqueRule[] = [], defaults: Row = {}) {
  const rows: Row[] = [];
  const check = (candidate: Row, self?: Row) => {
    for (const rule of rules) {
      const key = rule.key(candidate);
      if (key === null) continue;
      if (rows.some((other) => other !== self && rule.key(other) === key))
        throw p2002(rule.name);
    }
  };
  return {
    rows,
    findFirst: jest.fn(({ where }: { where?: Row }) => {
      const row = rows.find((r) => matches(r, where));
      return Promise.resolve(row ? { ...row } : null);
    }),
    findMany: jest.fn(({ where, take }: { where?: Row; take?: number }) =>
      Promise.resolve(
        rows
          .filter((r) => matches(r, where))
          .slice(0, take)
          .map((r) => ({ ...r })),
      ),
    ),
    findUnique: jest.fn(({ where }: { where: Row }) => {
      const [first] = Object.values(where);
      const flat = first && typeof first === 'object' ? (first as Row) : where;
      const row = rows.find((r) => matches(r, flat));
      return Promise.resolve(row ? { ...row } : null);
    }),
    // check() throws inside each executor, so a constraint clash rejects.
    create: jest.fn(
      ({ data }: { data: Row }) =>
        new Promise<Row>((resolve) => {
          const row = {
            id: nextId(),
            created_at: new Date(),
            ...defaults,
            ...data,
          };
          check(row);
          rows.push(row);
          resolve({ ...row });
        }),
    ),
    createMany: jest.fn(
      ({ data }: { data: Row[] }) =>
        new Promise<{ count: number }>((resolve) => {
          for (const item of data) {
            const row = {
              id: nextId(),
              created_at: new Date(),
              ...defaults,
              ...item,
            };
            check(row);
            rows.push(row);
          }
          resolve({ count: data.length });
        }),
    ),
    updateMany: jest.fn(
      ({ where, data }: { where?: Row; data: Row }) =>
        new Promise<{ count: number }>((resolve) => {
          const hits = rows.filter((r) => matches(r, where));
          for (const row of hits) {
            const next = { ...row };
            applyData(next, data);
            check(next, row);
            Object.assign(row, next);
          }
          resolve({ count: hits.length });
        }),
    ),
  };
}

const live = (states: string[], field: string) => (row: Row) =>
  typeof row.state === 'string' && states.includes(row.state)
    ? String(row[field])
    : null;

/** `$transaction` serialized; unknown models throw (no hidden authority writes). */
export function serialPrisma(models: Row): PrismaService {
  const guarded = new Proxy(models, {
    get(target, prop: string | symbol) {
      if (typeof prop === 'symbol' || prop in target)
        return target[prop as string];
      if (prop === 'then') return undefined;
      throw new Error(`unexpected model access: ${prop}`);
    },
  });
  let chain: Promise<unknown> = Promise.resolve();
  const root: Row = {
    $transaction: (fn: (tx: Row) => Promise<unknown>) => {
      const run = chain.then(() => fn(guarded));
      chain = run.catch(() => undefined);
      return run;
    },
  };
  const prisma = new Proxy(root, {
    get(target, prop: string | symbol) {
      if (typeof prop === 'symbol' || prop in target)
        return target[prop as string];
      return guarded[prop];
    },
  });
  return prisma as unknown as PrismaService;
}

export function makeClaimsDb() {
  const slugClaims = makeTable(
    [
      {
        name: 'tenant_slug_claims_live_slug',
        key: live(['reserved', 'confirmed'], 'slug'),
      },
      {
        name: 'tenant_slug_claims_live_tenant',
        key: live(['reserved', 'confirmed'], 'tenant_id'),
      },
    ],
    { expires_at: null, confirmed_at: null, released_at: null },
  );
  const domainClaims = makeTable(
    [
      {
        name: 'tenant_domain_claims_live_domain',
        key: live(['pending', 'verified'], 'domain'),
      },
      {
        name: 'tenant_domain_claims_proof_ref_key',
        key: (r) => (typeof r.proof_ref === 'string' ? r.proof_ref : null),
      },
    ],
    {
      challenge_ref: null,
      challenge_issued_at: null,
      challenge_expires_at: null,
      proof_ref: null,
      verified_at: null,
      removed_at: null,
    },
  );
  const events = makeTable([
    {
      name: 'tenant_claim_events_tenant_intent_key',
      key: (r) => `${String(r.tenant_id)}|${String(r.intent_id)}`,
    },
  ]);
  const audits = makeTable();
  const models: Row = {
    tenant_slug_claims: slugClaims,
    tenant_domain_claims: domainClaims,
    tenants: makeTable(),
    tenant_claim_events: events,
    audit_logs: audits,
    $executeRaw: jest.fn(() => Promise.resolve(1)),
  };
  return {
    models,
    slugClaims,
    domainClaims,
    events,
    audits,
    prisma: serialPrisma(models),
  };
}
