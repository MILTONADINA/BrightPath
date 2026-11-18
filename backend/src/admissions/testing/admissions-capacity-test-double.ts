import { Prisma } from '@prisma/client';
import { later } from './admissions-later';

type Row = Record<string, unknown>;

function matchValue(actual: unknown, expected: unknown): boolean {
  if (expected && typeof expected === 'object' && 'in' in expected) {
    return (expected as { in: unknown[] }).in.includes(actual);
  }
  return actual === expected;
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) =>
    matchValue(row[key], value),
  );
}

function uniqueViolation(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('unique constraint', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

/**
 * In-memory stand-in for `admission_capacity_reservations`, shared by the specs
 * that exercise reservations or release them. It enforces the migration's three
 * unique rules (intent, one active holder per slot, one active reservation per
 * offer) with a Prisma P2002, as the database would. The rows are read lazily so a
 * transaction rollback that swaps the table array is seen.
 */
export function capacityReservationsDelegate(rows: () => Row[]) {
  let nextId = 1;
  return {
    findFirst: (args: { where?: Row }) =>
      later(() => rows().find((row) => matches(row, args.where)) ?? null),
    findMany: (args: { where?: Row; take?: number }) =>
      later(() =>
        rows()
          .filter((row) => matches(row, args.where))
          .sort((a, b) => Number(a.slot_no) - Number(b.slot_no))
          .slice(0, args.take ?? 100),
      ),
    create: (args: { data: Row }) =>
      later(() => {
        const data = args.data;
        const clash = rows().some(
          (row) =>
            (row.tenant_id === data.tenant_id &&
              row.intent_id === data.intent_id) ||
            (row.state === 'RESERVED' &&
              row.tenant_id === data.tenant_id &&
              row.organization_id === data.organization_id &&
              (row.offer_id === data.offer_id ||
                (row.programme_id === data.programme_id &&
                  row.period_id === data.period_id &&
                  row.slot_no === data.slot_no))),
        );
        if (clash) throw uniqueViolation();
        const row: Row = {
          id: `reservation-${nextId++}`,
          state: 'RESERVED',
          released_at: null,
          created_at: new Date('2026-11-10T08:00:00Z'),
          ...data,
        };
        rows().push(row);
        return row;
      }),
    updateMany: (args: { where?: Row; data: Row }) =>
      later(() => {
        const targets = rows().filter((row) => matches(row, args.where));
        for (const row of targets) Object.assign(row, args.data);
        return { count: targets.length };
      }),
  };
}
