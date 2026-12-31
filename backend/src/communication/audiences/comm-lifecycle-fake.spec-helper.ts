import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Test support: in-memory Prisma tables that APPLY the where the backend sends,
 * so a predicate dropped from a query lets another school's row through and a
 * test fails. Database constraints are proven on PGlite, not here.
 */
export type Row = Record<string, unknown>;

/** The double, handed out as the PrismaService the way Nest injects it. */
export async function fakePrisma(db: object): Promise<PrismaService> {
  const moduleRef = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: db }],
  }).compile();
  return moduleRef.get(PrismaService);
}

function matchesValue(actual: unknown, want: unknown): boolean {
  if (want === null) return actual === null || actual === undefined;
  if (want && typeof want === 'object' && !(want instanceof Date)) {
    return Object.entries(want as Row).every(([op, value]) => {
      if (op === 'in') return (value as unknown[]).includes(actual);
      if (op === 'gt') return (actual as Date) > (value as Date);
      if (op === 'lte') return (actual as Date) <= (value as Date);
      if (op === 'not') return !matchesValue(actual, value);
      throw new Error(`unmodelled operator ${op}`);
    });
  }
  return actual === want;
}

export function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'OR') return (want as Row[]).some((w) => matches(row, w));
    return matchesValue(row[key], want);
  });
}

interface Query {
  where?: Row;
  orderBy?: Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[];
  cursor?: { id: unknown };
  skip?: number;
  take?: number;
}

export function table(rows: Row[], prefix = 'row') {
  let seq = 0;
  const select = (query: Query = {}) => {
    const found = rows.filter((row) => matches(row, query.where));
    const primary = Array.isArray(query.orderBy)
      ? query.orderBy[0]
      : query.orderBy;
    const [key, direction] = Object.entries(primary ?? {})[0] ?? [];
    if (key) {
      found.sort((a, b) =>
        direction === 'desc'
          ? Number(b[key]) - Number(a[key])
          : Number(a[key]) - Number(b[key]),
      );
    }
    return found;
  };
  const insert = (data: Row): Row => {
    seq += 1;
    const row = {
      id: `00000000-0000-4000-8000-${prefix}${String(seq).padStart(4, '0')}`,
      created_at: new Date(),
      ...data,
    };
    rows.push(row);
    return row;
  };
  return {
    findFirst: jest.fn((query: Query) =>
      Promise.resolve(select(query)[0] ?? null),
    ),
    findMany: jest.fn((query: Query) => {
      // A cursor read starts at the cursor row; `skip: 1` then passes it.
      const at = query.cursor
        ? select(query).findIndex((row) => row.id === query.cursor?.id)
        : 0;
      const from = at + (query.skip ?? 0);
      return Promise.resolve(
        select(query).slice(from, from + (query.take ?? rows.length)),
      );
    }),
    count: jest.fn((query: Query) => Promise.resolve(select(query).length)),
    create: jest.fn(({ data }: { data: Row }) => Promise.resolve(insert(data))),
    createMany: jest.fn(({ data }: { data: Row[] }) => {
      data.forEach(insert);
      return Promise.resolve({ count: data.length });
    }),
  };
}

export const IDS = {
  tenant: '10000000-0000-4000-8000-000000000001',
  otherTenant: '10000000-0000-4000-8000-000000000002',
  school: '20000000-0000-4000-8000-000000000001',
  otherSchool: '20000000-0000-4000-8000-000000000002',
  drafter: '30000000-0000-4000-8000-000000000001',
  approver: '30000000-0000-4000-8000-000000000002',
  conversation: '40000000-0000-4000-8000-000000000001',
  link: '50000000-0000-4000-8000-000000000001',
  secondLink: '50000000-0000-4000-8000-000000000002',
  learner: '60000000-0000-4000-8000-000000000001',
  guardian: '70000000-0000-4000-8000-000000000001',
};

export const intent = (n: number) =>
  `80000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
