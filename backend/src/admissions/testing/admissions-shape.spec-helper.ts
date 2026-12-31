import { randomUUID } from 'node:crypto';
import { selectHonouringPrisma } from '../../common/testing/prisma-select.spec-helper';

/**
 * In-memory Prisma for the admissions response-shape specs (INV-CONTRACT-023).
 * Every created row carries ALL of its table's columns (the database defaults
 * included), so a mapper that leaked a column would be caught, and the client
 * honours `select` like the real one. It implements only the calls the
 * admissions command and inbox services make.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type Order = Record<string, 'asc' | 'desc'>;

export const SHAPE_NOW = new Date('2026-11-20T09:30:00.000Z');

/** Database defaults the services rely on, per table. */
const DEFAULTS: Record<string, Row> = {
  admission_appeals: {
    appeal_state: 'PENDING',
    resolution: null,
    resolution_reason: null,
    resolved_by: null,
    resolved_at: null,
  },
  admission_capacity_reservations: { state: 'RESERVED', released_at: null },
  admission_evidence_requests: {
    delivery_state: 'PENDING',
    requested_by: null,
  },
  admission_offers: {
    offer_state: 'ISSUED',
    superseded_at: null,
    expired_at: null,
  },
  admission_reviews: { conflict_declared: false, source_versions: {} },
  admission_applications: { version: 1 },
};

function same(value: unknown, expected: unknown): boolean {
  if (value instanceof Date && expected instanceof Date) {
    return value.getTime() === expected.getTime();
  }
  return value === expected;
}

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond === null) return value === null || value === undefined;
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as { in?: unknown[]; gt?: Date | number };
      if (c.in) return c.in.includes(value);
      if (c.gt !== undefined) return Number(value) > Number(c.gt);
      return true;
    }
    return same(value, cond);
  });
}

function ordered(rows: Row[], orderBy?: Order | Order[]): Row[] {
  const keys = (
    Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []
  ).flatMap((entry) => Object.entries(entry));
  return [...rows].sort((a, b) => {
    for (const [key, dir] of keys) {
      const x = Number(a[key] instanceof Date ? +a[key] : a[key]);
      const y = Number(b[key] instanceof Date ? +b[key] : b[key]);
      const cmp = Number.isNaN(x)
        ? String(a[key]).localeCompare(String(b[key]))
        : x - y;
      if (cmp !== 0) return dir === 'desc' ? -cmp : cmp;
    }
    return 0;
  });
}

function applyData(row: Row, data: Row): void {
  for (const [key, value] of Object.entries(data)) {
    const inc = (value as { increment?: number } | null)?.increment;
    row[key] = typeof inc === 'number' ? Number(row[key]) + inc : value;
  }
}

export function admissionsShapePrisma(tables: Record<string, Row[]>) {
  const rows = (name: string) => (tables[name] ??= []);
  const findMany = (
    name: string,
    args: { where?: Where; orderBy?: Order | Order[]; take?: number } = {},
  ) =>
    ordered(
      rows(name).filter((row) => matches(row, args.where)),
      args.orderBy,
    ).slice(0, args.take ?? 100);
  const delegate = (name: string) => ({
    findFirst: (args: { where?: Where; orderBy?: Order | Order[] }) =>
      Promise.resolve(findMany(name, args)[0] ?? null),
    findMany: (args: { where?: Where; orderBy?: Order; take?: number }) =>
      Promise.resolve(findMany(name, args)),
    create: ({ data }: { data: Row }) => {
      const row: Row = {
        id: randomUUID(),
        created_at: SHAPE_NOW,
        ...DEFAULTS[name],
        ...data,
      };
      rows(name).push(row);
      return Promise.resolve({ ...row });
    },
    updateMany: ({ where, data }: { where?: Where; data: Row }) => {
      const hits = rows(name).filter((row) => matches(row, where));
      for (const row of hits) applyData(row, data);
      return Promise.resolve({ count: hits.length });
    },
  });
  const cache = new Map<string, ReturnType<typeof delegate>>();
  const client: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_target, name: string) => {
        if (name === '$queryRaw') {
          return (
            _sql: TemplateStringsArray,
            tenantId: string,
            schoolId: string,
          ) =>
            Promise.resolve(
              rows('organizations').filter(
                (row) => row.tenant_id === tenantId && row.id === schoolId,
              ),
            );
        }
        if (name === '$transaction') {
          return (work: (tx: unknown) => unknown) => work(client);
        }
        if (name === 'then') return undefined;
        if (!cache.has(name)) cache.set(name, delegate(name));
        return cache.get(name);
      },
    },
  );
  return selectHonouringPrisma(client);
}

/** The school-scope gate is proved elsewhere; the shape specs admit the actor. */
export const admitAllScope = {
  assert: () => Promise.resolve(),
  holds: () => Promise.resolve(true),
} as never;

export const silentAudit = { logAwait: () => Promise.resolve() } as never;
