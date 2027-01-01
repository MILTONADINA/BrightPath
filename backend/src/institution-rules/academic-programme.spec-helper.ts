import { prismaStub } from '../grades/prisma-stub.spec-helper';
import * as duty from './institution-rule-duty.helper';

/** In-memory tables for the academic-programme specs (STRUCT-PROG-001..004). */

export const T1 = '11111111-1111-4111-8111-111111111111';
export const T2 = '22222222-2222-4222-8222-222222222222';
export const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const SCHOOL_C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
export const DEPT_A = 'd0000000-0000-4000-8000-00000000000a';
export const DEPT_B = 'd0000000-0000-4000-8000-00000000000b';
export const DEPT_C = 'd0000000-0000-4000-8000-00000000000c';
export const LEGACY = 'e0000000-0000-4000-8000-000000000001';
export const DRAFTER = 'd1111111-1111-4111-8111-111111111111';
export const APPROVER = 'a1111111-1111-4111-8111-111111111111';

export type Row = Record<string, unknown>;
type Data = Record<string, Row[]>;

/** Relation filters the queries under test use: model field -> parent table. */
const RELATIONS: Record<string, [string, string]> = {
  academic_departments: ['academic_departments', 'department_id'],
  faculties: ['faculties', 'faculty_id'],
};

function matches(data: Data, row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') {
      return (want as Row[]).some((branch) => matches(data, row, branch));
    }
    const relation = RELATIONS[key];
    if (relation) {
      const parent = data[relation[0]].find((p) => p.id === row[relation[1]]);
      return !!parent && matches(data, parent, want as Row);
    }
    if (want && typeof want === 'object' && !(want instanceof Date)) {
      const value = row[key] as string | number | Date;
      if ('in' in want) return (want.in as unknown[]).includes(value);
      if ('lte' in want) return value <= (want.lte as Date);
      if ('gt' in want) return value > (want.gt as string);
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

function table(data: Data, name: string) {
  const rows = data[name];
  const find = ({ where, orderBy, take, skip, cursor }: FindArgs) => {
    const order = [orderBy ?? []].flat();
    let out = rows
      .filter((row) => matches(data, row, where))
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
    const from = skip ?? 0;
    return out.slice(from, take === undefined ? undefined : from + take);
  };
  return {
    findMany: jest.fn((args: FindArgs) => Promise.resolve(find(args))),
    findFirst: jest.fn((args: FindArgs) =>
      Promise.resolve(find({ ...args, take: 1 })[0] ?? null),
    ),
    count: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(rows.filter((row) => matches(data, row, where)).length),
    ),
    groupBy: jest.fn(({ by, where }: { by: string[]; where: Row }) => {
      const latest = new Map<unknown, number>();
      for (const row of rows.filter((r) => matches(data, r, where))) {
        const key = row[by[0]];
        latest.set(
          key,
          Math.max(latest.get(key) ?? 0, row.version_no as number),
        );
      }
      return Promise.resolve(
        [...latest].map(([key, version_no]) => ({
          [by[0]]: key,
          _max: { version_no },
        })),
      );
    }),
    create: jest.fn(({ data: values }: { data: Row }) => {
      const n = String(rows.length + 1).padStart(12, '0');
      const row = {
        id: `${name.length.toString().padStart(8, '0')}-0000-4000-8000-${n}`,
        created_at: new Date(),
        published_at: new Date(),
        ...values,
      };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}

const school = (id: string, tenant_id: string) => ({
  id,
  tenant_id,
  type: 'school',
});

export async function programmeDb(seed: Data = {}) {
  // These domain tables have no grant store. The AppModule chain exercises
  // the real locked duty with access_grants and withdrawal (FR-025 AC16).
  jest.spyOn(duty, 'requireLiveRuleDuty').mockResolvedValue(undefined);
  const data: Data = {
    organizations: [
      school(SCHOOL_A, T1),
      school(SCHOOL_B, T1),
      school(SCHOOL_C, T2),
    ],
    faculties: [
      { id: 'fa', tenant_id: T1, organization_id: SCHOOL_A },
      { id: 'fb', tenant_id: T1, organization_id: SCHOOL_B },
      { id: 'fc', tenant_id: T2, organization_id: SCHOOL_C },
    ],
    academic_departments: [
      { id: DEPT_A, tenant_id: T1, faculty_id: 'fa' },
      { id: DEPT_B, tenant_id: T1, faculty_id: 'fb' },
      { id: DEPT_C, tenant_id: T2, faculty_id: 'fc' },
    ],
    academic_programs: [
      {
        id: LEGACY,
        tenant_id: T1,
        department_id: DEPT_A,
        code: 'BSC-LEG',
        name: 'Legacy programme',
        program_type: 'degree',
        duration_years: '3.0',
        total_credits: 360,
        description: null,
        requirements: null,
        is_active: true,
      },
    ],
    academic_programme_drafts: [],
    academic_programme_versions: [],
    ...seed,
  };
  const tables = Object.fromEntries(
    Object.keys(data).map((name) => [name, table(data, name)]),
  );
  const client = {
    ...tables,
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: (work: (tx: unknown) => Promise<unknown>): Promise<unknown> =>
      work(client),
  };
  /** `tables` are the same doubles, typed as mocks. */
  return { data, tables, client, prisma: await prismaStub(client) };
}

export const draftDto = (over: object = {}) => ({
  organization_id: SCHOOL_A,
  department_id: DEPT_A,
  code: 'BSC-CS',
  name: 'Computer Science',
  program_type: 'degree',
  duration_years: '3.0',
  total_credits: 360,
  is_offered: true,
  effective_from: '2026-01-01T00:00:00Z',
  base_version: 0,
  reason: 'Senate minute',
  ...over,
});

/** `status code` of a refusal, or `no refusal`. */
export const refusalOf = async (work: Promise<unknown>) => {
  try {
    await work;
    return 'no refusal';
  } catch (error) {
    const { response, status } = error as {
      response?: { code?: string };
      status?: number;
    };
    return `${status} ${response?.code}`;
  }
};
