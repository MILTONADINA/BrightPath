/**
 * Shared two-tenant / two-sibling-school fixture for the PREFLIGHT G6.3 specs.
 * Prisma runs as service_role and bypasses RLS, so the fake APPLIES the real
 * `where` the backend sends to seeded rows: a dropped tenant_id or school
 * predicate returns another scope's row.
 */
import { isDutyRuleRead } from '../../auth/duty-conflicts/duty-reads.spec-helper';

export const TENANT_A = 'tenant-a';
export const TENANT_B = 'tenant-b';
export const A1 = 'school-a1';
export const A2 = 'school-a2';
export const B1 = 'school-b1';
export const USER_A1 = 'user-a1-admin';

export type Row = Record<string, unknown>;
export type Where = Record<string, unknown>;

const OPERATORS = ['in', 'not', 'is', 'none', 'some', 'gt', 'gte', 'lt', 'lte'];

function matchValue(actual: unknown, want: unknown): boolean {
  if (want === null) return actual === null || actual === undefined;
  if (want instanceof Date) return actual instanceof Date && +actual === +want;
  if (want && typeof want === 'object') {
    const w = want as Row;
    const keys = Object.keys(w);
    if (keys.some((k) => OPERATORS.includes(k))) {
      return keys.every((k) => {
        const v = w[k];
        if (k === 'in') return (v as unknown[]).includes(actual);
        if (k === 'not') return !matchValue(actual, v);
        if (k === 'is') return matches((actual as Row) ?? {}, v as Where);
        if (k === 'none')
          return !((actual as Row[]) ?? []).some((r) => matches(r, v as Where));
        if (k === 'some')
          return ((actual as Row[]) ?? []).some((r) => matches(r, v as Where));
        if (k === 'gt') return (actual as Date) > (v as Date);
        if (k === 'gte') return (actual as Date) >= (v as Date);
        if (k === 'lt') return (actual as Date) < (v as Date);
        return (actual as Date) <= (v as Date);
      });
    }
    return matches((actual as Row) ?? {}, w);
  }
  return actual === want;
}

export function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'AND')
      return [want as Where | Where[]].flat().every((w) => matches(row, w));
    if (key === 'OR') return (want as Where[]).some((w) => matches(row, w));
    if (key === 'NOT')
      return ![want as Where | Where[]].flat().some((w) => matches(row, w));
    return matchValue(row[key], want);
  });
}

export type Seen = { table: string; op: string; where: Where | undefined };

export function fakePrisma(tables: Record<string, Row[]>) {
  const seen: Seen[] = [];
  const prisma: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, table: string) => {
        if (table === '$transaction')
          return (arg: unknown) =>
            Promise.resolve(
              typeof arg === 'function'
                ? (arg as (client: unknown) => unknown)(prisma)
                : arg,
            );
        if (table === '$queryRaw')
          return (sql: { text: string; values: unknown[] }) => {
            // Feature 82 FR-017: no duty-rule version is published here.
            if (isDutyRuleRead(sql)) return Promise.resolve([]);
            seen.push({ table, op: 'raw', where: undefined });
            if (sql.text.includes('AS net_allocated')) {
              return Promise.resolve(
                (tables.invoices ?? [])
                  .filter((row) => sql.values.includes(row.id))
                  .map((row) => ({
                    obligation_id: row.id,
                    net_allocated: '0.00',
                  })),
              );
            }
            return Promise.resolve(tables.$queryRaw ?? []);
          };
        if (table === '$executeRaw')
          return () => {
            seen.push({ table, op: 'raw', where: undefined });
            return Promise.resolve(0);
          };
        const rows = (tables[table] ??= []);
        const rec =
          (op: string, fn: (a?: { where?: Where; data?: Row }) => unknown) =>
          (a?: { where?: Where; data?: Row }) => {
            seen.push({ table, op, where: a?.where });
            return Promise.resolve(fn(a));
          };
        const pick = (a?: { where?: Where }) =>
          rows.filter((r) => matches(r, a?.where));
        return {
          findFirst: rec('findFirst', (a) => pick(a)[0] ?? null),
          findUnique: rec('findUnique', (a) => pick(a)[0] ?? null),
          findMany: rec('findMany', (a) =>
            pick(a).slice(0, (a as { take?: number })?.take),
          ),
          count: rec('count', (a) => pick(a).length),
          create: rec('create', (a) => {
            const data = (a as { data?: Row })?.data ?? {};
            const row = { id: `${table}-${rows.length + 1}`, ...data };
            rows.push(row);
            return row;
          }),
          update: rec('update', (a) => {
            const hit = pick(a)[0];
            if (!hit) throw new Error('Record not found');
            Object.assign(hit, a?.data ?? {});
            return hit;
          }),
          updateMany: rec('updateMany', (a) => {
            const hit = pick(a);
            const data = (a as { data?: Row })?.data ?? {};
            hit.forEach((r) => Object.assign(r, data));
            return { count: hit.length };
          }),
        };
      },
    },
  );
  return { prisma: prisma as never, seen };
}
