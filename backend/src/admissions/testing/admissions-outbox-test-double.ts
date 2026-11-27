import { Prisma } from '@prisma/client';
import { later } from './admissions-later';

type Row = Record<string, unknown>;

/**
 * Where-clause matching shared by the outbox and delivery-attempt doubles. It
 * honours equality and the `in`, `lt` and `not` filters the relay uses.
 */
export function matchesWhere(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, expected]) => {
    const actual = row[key];
    if (
      expected &&
      typeof expected === 'object' &&
      !(expected instanceof Date) &&
      !Array.isArray(expected)
    ) {
      const filter = expected as { in?: unknown[]; lt?: number; not?: unknown };
      if (filter.in !== undefined && !filter.in.includes(actual)) return false;
      if (filter.lt !== undefined && !(Number(actual) < filter.lt))
        return false;
      if ('not' in filter && actual === filter.not) return false;
      return true;
    }
    return actual === expected;
  });
}

/**
 * In-memory stand-in for `admission_outbox` (FR-021). It keeps the migration's
 * unique rule, one fact per (tenant, aggregate type, aggregate, event), and refuses
 * a duplicate with a Prisma P2002 as the database would. `rows` may be lazy so a
 * spec's transaction rollback can swap the table array. `updateMany` applies the
 * relay's compare-and-set on attempts and delivery state.
 */
export function outboxDelegate(rows?: () => Row[]) {
  const store: Row[] = [];
  const table = rows ?? (() => store);
  return {
    all: () => table(),
    create: (args: { data: Row }) =>
      later(() => {
        const data = args.data;
        const clash = table().some(
          (row) =>
            row.tenant_id === data.tenant_id &&
            row.aggregate_type === data.aggregate_type &&
            row.aggregate_id === data.aggregate_id &&
            row.event_type === data.event_type,
        );
        if (clash) {
          throw new Prisma.PrismaClientKnownRequestError('unique constraint', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row: Row = {
          id: `outbox-${table().length + 1}`,
          delivery_state: 'PENDING',
          attempts: 0,
          delivered_at: null,
          ...data,
        };
        table().push(row);
        return row;
      }),
    findMany: (args: { where?: Row; take?: number }) =>
      later(() =>
        table()
          .filter((row) => matchesWhere(row, args.where))
          .slice(0, args.take ?? Number.MAX_SAFE_INTEGER),
      ),
    updateMany: (args: { where?: Row; data: Row }) =>
      later(() => {
        const targets = table().filter((row) => matchesWhere(row, args.where));
        for (const row of targets) Object.assign(row, args.data);
        return { count: targets.length };
      }),
  };
}

/**
 * In-memory stand-in for `admission_notice_delivery_attempts` (append-only, one
 * row per channel per attempt number of an outbox fact).
 */
export function deliveryAttemptsDelegate(rows?: () => Row[]) {
  const store: Row[] = [];
  const table = rows ?? (() => store);
  return {
    all: () => table(),
    create: (args: { data: Row }) =>
      later(() => {
        const data = args.data;
        const clash = table().some(
          (row) =>
            row.tenant_id === data.tenant_id &&
            row.outbox_id === data.outbox_id &&
            row.channel === data.channel &&
            row.attempt_no === data.attempt_no,
        );
        if (clash) {
          throw new Prisma.PrismaClientKnownRequestError('unique constraint', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row: Row = { id: `attempt-${table().length + 1}`, ...data };
        table().push(row);
        return row;
      }),
    findMany: (args: { where?: Row; take?: number }) =>
      later(() =>
        table()
          .filter((row) => matchesWhere(row, args.where))
          .slice(0, args.take ?? Number.MAX_SAFE_INTEGER),
      ),
  };
}
