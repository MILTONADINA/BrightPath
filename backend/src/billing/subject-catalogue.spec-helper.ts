import { prismaStub } from '../grades/prisma-stub.spec-helper';

export const T1 = '11111111-1111-4111-8111-111111111111';
export const T2 = '22222222-2222-4222-8222-222222222222';
export const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const DRAFTER = 'd1111111-1111-4111-8111-111111111111';
export const APPROVER = 'a1111111-1111-4111-8111-111111111111';

export const GRADE = '9a111111-1111-4111-8111-111111111111';
export const OTHER_GRADE = '9a222222-2222-4222-8222-222222222222';
export const PROGRAMME = '9b111111-1111-4111-8111-111111111111';

export type Row = Record<string, unknown>;

/** Equality, `in` and `lte` predicates, as the queries under test use them. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR' && Array.isArray(want))
      return want.some((part: Row) => matches(row, part));
    if (key === 'source_organization_id') return (row[key] ?? null) === want;
    if (want === null) return (row[key] ?? null) === null;
    if (want && typeof want === 'object' && !(want instanceof Date)) {
      if ('gt' in want) return (row[key] as string) > (want.gt as string);
      if ('in' in want) return (want.in as unknown[]).includes(row[key]);
      throw new Error(`Unsupported predicate on ${key}`);
    }
    return row[key] === want;
  });
}

interface FindArgs {
  where: Row;
  orderBy?: Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[];
  take?: number;
  skip?: number;
  cursor?: { id: string };
}

function table(rows: Row[], clock: () => Date) {
  const find = ({ where, orderBy, take, skip, cursor }: FindArgs) => {
    const order = [orderBy ?? []].flat();
    let out = rows
      .filter((row) => matches(row, where))
      .sort((a, b) => {
        for (const clause of order) {
          const [key, direction] = Object.entries(clause)[0];
          const left = a[key] as string | number | Date;
          const right = b[key] as string | number | Date;
          if (left === right) continue;
          const sign = left > right ? 1 : -1;
          return direction === 'asc' ? sign : -sign;
        }
        return 0;
      });
    if (cursor) out = out.slice(out.findIndex((row) => row.id === cursor.id));
    return out.slice(skip ?? 0, take === undefined ? undefined : skip! + take);
  };
  return {
    findMany: jest.fn((args: FindArgs) =>
      Promise.resolve(find({ ...args, skip: args.skip ?? 0 })),
    ),
    findFirst: jest.fn((args: FindArgs) =>
      Promise.resolve(find({ ...args, skip: 0 })[0] ?? null),
    ),
    findUnique: jest.fn((args: FindArgs) =>
      Promise.resolve(find({ ...args, skip: 0 })[0] ?? null),
    ),
    count: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(rows.filter((row) => matches(row, where)).length),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const n = rows.length + 1;
      const row = {
        id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
        created_at: clock(),
        published_at: clock(),
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}

export const grade = (
  id: string,
  organization_id: string,
  name: string,
  tenant_id = T1,
) => ({ id, tenant_id, organization_id, name, is_active: true });

export async function catalogueDb(seed: Record<string, Row[]> = {}) {
  let tick = 0;
  const clock = () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++));
  const data: Record<string, Row[]> = {
    profiles: [
      { id: DRAFTER, tenant_id: T1 },
      { id: APPROVER, tenant_id: T1 },
    ],
    organizations: [
      { id: SCHOOL_A, tenant_id: T1, type: 'school' },
      { id: SCHOOL_B, tenant_id: T1, type: 'school' },
    ],
    subjects: [
      { id: 's1', tenant_id: T1, code: 'MATH', is_active: true },
      { id: 's2', tenant_id: T1, code: 'ENG', is_active: true },
      { id: 's3', tenant_id: T1, code: 'OLD', is_active: false },
      { id: 's4', tenant_id: T2, code: 'ART', is_active: true },
    ],
    subject_catalog: [],
    tenants: [{ id: T1, timezone: 'Africa/Nairobi' }],
    grade_levels: [
      grade(GRADE, SCHOOL_A, 'Form 1'),
      grade(OTHER_GRADE, SCHOOL_A, 'Form 2'),
    ],
    programs: [
      {
        id: PROGRAMME,
        tenant_id: T1,
        organization_id: SCHOOL_A,
        program_name: 'Sciences',
        is_active: true,
      },
    ],
    subject_catalogue_drafts: [],
    subject_catalogue_draft_intents: [],
    subject_catalogue_versions: [],
    ...seed,
  };
  const tables = Object.fromEntries(
    Object.entries(data).map(([name, rows]) => [name, table(rows, clock)]),
  );
  const client = {
    ...tables,
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: (work: (tx: unknown) => Promise<unknown>): Promise<unknown> =>
      work(client),
  };
  return {
    data,
    /** The table doubles, typed as mocks. */
    tables,
    client,
    prisma: await prismaStub(client),
  };
}
