import { Prisma } from '@prisma/client';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';

/**
 * Test support for the privacy-rights response-shape specs (INV-CONTRACT-023):
 * an in-memory Prisma whose tables return whole rows shaped like the schema
 * (every column, nullable defaults included), wrapped so `select` is honoured
 * like the real client. Equality on scalar `where` keys only; object filters
 * (scope `OR`, `in`) are ignored because scope is not what these specs prove.
 * A second insert under the same `(tenant_id, intent_id)` raises P2002.
 */
type Row = Record<string, unknown>;

const matches = (row: Row, where: Row = {}) =>
  Object.entries(where).every(
    ([key, value]) =>
      (value !== null &&
        typeof value === 'object' &&
        !(value instanceof Date)) ||
      row[key] === value,
  );

function applyData(row: Row, data: Row) {
  for (const [key, value] of Object.entries(data)) {
    const increment =
      value !== null && typeof value === 'object' && 'increment' in value
        ? (value as { increment: number }).increment
        : undefined;
    row[key] = increment === undefined ? value : Number(row[key]) + increment;
  }
}

function table(defaults: () => Row) {
  const rows: Row[] = [];
  const find = (where?: Row) => rows.find((r) => matches(r, where));
  return {
    rows,
    delegate: {
      findFirst: ({ where }: { where?: Row } = {}) =>
        Promise.resolve(find(where) ?? null),
      findFirstOrThrow: ({ where }: { where?: Row } = {}) => {
        const row = find(where);
        return row ? Promise.resolve(row) : Promise.reject(new Error('none'));
      },
      findMany: ({
        where,
        take,
        cursor,
      }: { where?: Row; take?: number; cursor?: { id: string } } = {}) => {
        const scoped = rows.filter((r) => matches(r, where));
        const start = cursor
          ? scoped.findIndex((r) => r.id === cursor.id) + 1
          : 0;
        return Promise.resolve(
          scoped.slice(start, take === undefined ? undefined : start + take),
        );
      },
      count: ({ where }: { where?: Row } = {}) =>
        Promise.resolve(rows.filter((r) => matches(r, where)).length),
      create: ({ data }: { data: Row }) => {
        if (
          data.intent_id !== undefined &&
          rows.some(
            (r) =>
              r.tenant_id === data.tenant_id && r.intent_id === data.intent_id,
          )
        ) {
          return Promise.reject(
            new Prisma.PrismaClientKnownRequestError('unique', {
              code: 'P2002',
              clientVersion: 'test',
            }),
          );
        }
        const row = { ...defaults(), ...data };
        rows.push(row);
        return Promise.resolve(row);
      },
      createMany: ({ data }: { data: Row[] }) => {
        data.forEach((d) => rows.push({ ...defaults(), ...d }));
        return Promise.resolve({ count: data.length });
      },
      /** Composite unique keys (`case_id_store`) are flattened into equality. */
      upsert: (args: { where: Row; create: Row }) => {
        const where = Object.assign({}, ...Object.values(args.where)) as Row;
        const found = find(where);
        if (found) return Promise.resolve(found);
        const row = { ...defaults(), ...args.create };
        rows.push(row);
        return Promise.resolve(row);
      },
      updateMany: ({ where, data }: { where?: Row; data: Row }) => {
        const hits = rows.filter((r) => matches(r, where));
        hits.forEach((r) => applyData(r, data));
        return Promise.resolve({ count: hits.length });
      },
    },
  };
}

let sequence = 0;
const uuid = () =>
  `e0000000-0000-4000-8000-${String((sequence += 1)).padStart(12, '0')}`;
const at = new Date('2026-11-01T08:00:00Z');

/** The privacy tables the fulfilment, restriction and case services touch. */
export function privacyMemoryPrisma() {
  const tables = {
    processing_restrictions: table(() => ({
      id: uuid(),
      organization_id: null,
      case_id: null,
      exceptions: [],
      lifted_at: null,
      lifted_by: null,
      lift_reason: null,
      version: 1,
      created_at: at,
    })),
    rights_cases: table(() => ({ id: uuid(), created_at: at, updated_at: at })),
    rights_work_items: table(() => ({
      id: uuid(),
      state: 'PENDING',
      lawful_exception_ref: null,
      retries: 0,
      attempt_ids: [],
      created_at: at,
      updated_at: at,
    })),
    rights_receipts: table(() => ({ id: uuid(), closed_at: at })),
    correction_links: table(() => ({
      id: uuid(),
      propagation: [],
      created_at: at,
    })),
    audit_logs: table(() => ({ id: uuid() })),
    students: table(() => ({ id: uuid() })),
  };
  const client: Row = Object.fromEntries(
    Object.entries(tables).map(([name, t]) => [name, t.delegate]),
  );
  client.$transaction = (fn: (tx: unknown) => unknown) =>
    Promise.resolve(fn(client));
  return { prisma: selectHonouringPrisma(client), tables };
}
