/**
 * In-memory Prisma for payer-as-text.real-route.spec.ts. It evaluates the
 * WHERE clauses the code really sends (tenant and school predicates included),
 * answers each raw statement by name and throws on one it does not model, and
 * starts every table empty. Excluded from the build (`*.spec-helper.ts`).
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';

export type Row = Record<string, unknown>;

const OPERATORS = new Set([
  'in',
  'not',
  'gt',
  'gte',
  'lt',
  'lte',
  'is',
  'isNot',
  'none',
]);

function scalar(value: unknown): unknown {
  return value instanceof Date ? value.getTime() : value;
}

function compare(a: unknown, b: unknown): number {
  const x = scalar(a);
  const y = scalar(b);
  if (typeof x === 'string' && typeof y === 'string') return x.localeCompare(y);
  return x === y ? 0 : (x as number) > (y as number) ? 1 : -1;
}

function operator(value: unknown, name: string, arg: unknown): boolean {
  if (name === 'in') return (arg as unknown[]).includes(value);
  if (name === 'not')
    return arg === null
      ? value !== null
      : value !== null && scalar(value) !== scalar(arg);
  if (name === 'is')
    return arg === null
      ? value === null
      : value !== null && matches(value as Row, arg as Row);
  if (name === 'isNot')
    return arg === null
      ? value !== null
      : value === null || !matches(value as Row, arg as Row);
  if (name === 'none')
    return !(value as Row[]).some((r) => matches(r, arg as Row));
  if (value === null) return false;
  const order = compare(value, arg);
  if (name === 'gt') return order > 0;
  if (name === 'gte') return order >= 0;
  if (name === 'lt') return order < 0;
  return order <= 0;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'AND')
      return [cond].flat().every((w) => matches(row, w as Row));
    if (key === 'OR') return (cond as Row[]).some((w) => matches(row, w));
    const value = row[key] ?? null;
    if (cond === null || typeof cond !== 'object' || cond instanceof Date)
      return scalar(value) === scalar(cond);
    const entries = Object.entries(cond as Row).filter(
      ([, v]) => v !== undefined,
    );
    if (entries.every(([name]) => OPERATORS.has(name)))
      return entries.every(([name, arg]) => operator(value, name, arg));
    if (entries.some(([name]) => OPERATORS.has(name)))
      throw new Error(`Unsupported filter on ${key}`);
    return value !== null && matches(value as Row, cond as Row);
  });
}

interface Args {
  where?: Row;
  data?: Row;
  take?: number;
  by?: string[];
  orderBy?: Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[];
  _sum?: Record<string, boolean>;
}

function summed(rows: Row[], fields: Record<string, boolean> = {}): Row {
  return Object.fromEntries<unknown>(
    Object.keys(fields).map((field) => {
      const values = rows.map((r) => r[field]).filter((v) => v != null);
      if (values.length === 0) return [field, null];
      if (typeof values[0] === 'bigint')
        return [field, (values as bigint[]).reduce((a, b) => a + b, 0n)];
      return [
        field,
        (values as Prisma.Decimal[]).reduce(
          (a, b) => a.plus(b),
          new Prisma.Decimal(0),
        ),
      ];
    }),
  );
}

/** A Prisma call: answered later, and a throw rejects the promise. */
const later = <T>(work: () => T): Promise<T> => Promise.resolve().then(work);

export function payerTextPrisma() {
  const tables: Record<string, Row[]> = {};
  const rowsOf = (name: string): Row[] => (tables[name] ??= []);

  /** The two relations the ledger reads on a correction. */
  const hydrate = (name: string, row: Row): Row =>
    name !== 'ledger_corrections'
      ? row
      : {
          ...row,
          decision:
            rowsOf('ledger_correction_decisions').find(
              (d) => d.correction_id === row.id,
            ) ?? null,
          source:
            rowsOf('ledger_settlements').find(
              (s) =>
                s.id === row.source_id &&
                s.tenant_id === row.tenant_id &&
                s.organization_id === row.organization_id,
            ) ?? null,
        };

  const select = (name: string, args: Args = {}): Row[] => {
    const [order] = [args.orderBy ?? []].flat();
    const [field, direction] = Object.entries(order ?? {})[0] ?? [];
    const found = rowsOf(name)
      .map((row) => hydrate(name, row))
      .filter((row) => matches(row, args.where));
    if (field)
      found.sort(
        (a, b) => compare(a[field], b[field]) * (direction === 'desc' ? -1 : 1),
      );
    return args.take === undefined ? found : found.slice(0, args.take);
  };

  const insert = (name: string, data: Row): Row => {
    // The column default the session revocation read depends on.
    const defaults = name === 'user_sessions' ? { ended_at: null } : {};
    const row: Row = {
      id: randomUUID(),
      created_at: new Date(),
      ...defaults,
      ...data,
    };
    rowsOf(name).push(row);
    return hydrate(name, row);
  };

  const model = (name: string) => ({
    findMany: (args?: Args) => later(() => select(name, args)),
    findFirst: (args?: Args) => later(() => select(name, args)[0] ?? null),
    findUnique: (args?: Args) => later(() => select(name, args)[0] ?? null),
    count: (args?: Args) => later(() => select(name, args).length),
    create: ({ data }: { data: Row }) => later(() => insert(name, data)),
    createMany: ({ data }: { data: Row[] }) =>
      later(() => {
        data.forEach((row) => insert(name, row));
        return { count: data.length };
      }),
    updateMany: ({ where, data }: { where: Row; data: Row }) =>
      later(() => {
        const found = rowsOf(name).filter((row) => matches(row, where));
        found.forEach((row) => Object.assign(row, data));
        return { count: found.length };
      }),
    aggregate: (args: Args) =>
      later(() => {
        const found = select(name, { where: args.where });
        return {
          _sum: summed(found, args._sum),
          _count: { _all: found.length },
        };
      }),
    groupBy: (args: Args) =>
      later(() => {
        const groups = new Map<string, Row[]>();
        for (const row of select(name, { where: args.where })) {
          const key = (args.by ?? []).map((k) => String(row[k])).join('|');
          groups.set(key, [...(groups.get(key) ?? []), row]);
        }
        return [...groups.values()].map((found) => ({
          ...Object.fromEntries((args.by ?? []).map((k) => [k, found[0][k]])),
          _sum: summed(found, args._sum),
          _count: { _all: found.length },
        }));
      }),
  });

  const answer = (
    query: TemplateStringsArray | { sql: string; values: unknown[] },
    ...rest: unknown[]
  ): unknown[] => {
    const [sql, values] = Array.isArray(query)
      ? [(query as TemplateStringsArray).join('?'), rest]
      : [
          (query as { sql: string }).sql,
          (query as { values: unknown[] }).values,
        ];
    const where = (name: string, filter: Row) =>
      select(name, { where: filter });
    if (sql.includes('auth.mfa_factors'))
      return [
        {
          factor_id: null,
          elevated_at: null,
          principal_epoch: null,
          has_verified_factor: false,
        },
      ];
    if (sql.includes('pg_advisory_xact_lock')) return [{ locked: true }];
    if (sql.includes('FROM public.tenants'))
      return where('tenants', { id: values[0] });
    if (sql.includes('INSERT INTO public.authority_generations')) return [];
    if (sql.includes('FROM public.authority_generations'))
      return where('authority_generations', {
        tenant_id: values[0],
        subject_id: { in: [values[1], values[2]] },
      });
    if (sql.includes('FROM public.access_grants'))
      return where('access_grants', {
        tenant_id: values[0],
        organization_id: values[1],
        principal_id: values[2],
      });
    if (sql.includes('FROM public.organizations'))
      return where('organizations', { id: values[0], tenant_id: values[1] });
    if (sql.includes('FROM public.ledger_settlements'))
      return where('ledger_settlements', {
        id: values[0],
        tenant_id: values[1],
        organization_id: values[2],
      });
    if (sql.includes('FROM impersonation_logs'))
      return where('impersonation_logs', {
        id: values[0],
        admin_id: values[1],
      });
    if (sql.includes('FROM user_roles'))
      return where('user_roles', { user_id: values[0] });
    throw new Error(`Unmodelled raw statement: ${sql}`);
  };

  const raw = (
    query: Parameters<typeof answer>[0],
    ...rest: unknown[]
  ): Promise<unknown[]> => later(() => answer(query, ...rest));

  const models = new Map<string, ReturnType<typeof model>>();
  const fixed: Row = {
    $queryRaw: raw,
    $executeRaw: () => Promise.resolve(0),
    $transaction: (work: unknown) =>
      later(() =>
        typeof work === 'function'
          ? (work as (tx: unknown) => unknown)(client)
          : Promise.all(work as unknown[]),
      ),
  };
  // Prisma model delegates are snake_case; anything else (Nest lifecycle hook
  // names, `then`) stays absent.
  const client: Row = new Proxy(fixed, {
    get(target, prop) {
      if (typeof prop !== 'string' || prop in target)
        return Reflect.get(target, prop) as unknown;
      if (!/^[a-z_]+$/.test(prop) || prop === 'then') return undefined;
      if (!models.has(prop)) models.set(prop, model(prop));
      return models.get(prop);
    },
  });

  return {
    client,
    rows: rowsOf,
    reset: () => Object.keys(tables).forEach((k) => (tables[k].length = 0)),
  };
}
