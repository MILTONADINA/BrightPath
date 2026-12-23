/**
 * Feature 31 FR-003.b and FR-001.b: the two reads the academic set-up screens
 * pick from, proven on their routes over the real academic versions module with
 * only the database and authentication replaced.
 */
import { Module, type INestApplication } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import request from 'supertest';
import {
  moduleOver,
  grantWorld,
  table,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaModule } from '../prisma/prisma.module';
import { AcademicVersionsModule } from './academic-versions.module';

jest.setTimeout(300_000);

const id = (prefix: string, n: number) =>
  `${prefix}0000000-0000-4000-8000-00000000000${n}`;
const PAST = new Date('2020-01-01T00:00:00Z');

/** The application's validation, as app-setup.ts installs it. */
@Module({
  providers: [
    { provide: APP_PIPE, useFactory: () => new BrightPathValidationPipe() },
  ],
})
class Validation {}

/** The one matcher the two ordered tables below need: text, order and keyset. */
function holds(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, wanted]) => {
    if (wanted === undefined) return true;
    if (key === 'AND')
      return [wanted as Row | Row[]].flat().every((part) => holds(row, part));
    if (key === 'OR') return (wanted as Row[]).some((part) => holds(row, part));
    const value = row[key] ?? null;
    if (wanted instanceof Date)
      return value instanceof Date && value.getTime() === wanted.getTime();
    if (wanted === null || typeof wanted !== 'object') return value === wanted;
    const condition = wanted as Row;
    if ('is' in condition)
      return value !== null && holds(value as Row, condition.is as Row);
    return Object.entries(condition).every(([operator, bound]) => {
      if (operator === 'mode') return true;
      if (operator === 'in') return (bound as unknown[]).includes(value);
      if (operator === 'gt')
        return value !== null && (value as string) > (bound as string);
      if (operator === 'gte')
        return value !== null && (value as Date) >= (bound as Date);
      if (operator === 'lt')
        return value !== null && (value as Date) < (bound as Date);
      if (operator === 'contains')
        return String(value)
          .toLowerCase()
          .includes(String(bound).toLowerCase());
      throw new Error(`unmodelled operator ${operator}`);
    });
  });
}

/** `table` filters but does not order or match text; the choices read does. */
function staffTable(rows: Row[]) {
  const found = (where?: Row) =>
    rows
      .filter((row) => holds(row, where))
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return {
    ...table(rows),
    findMany: ({ where, take }: { where?: Row; take?: number } = {}) =>
      Promise.resolve(found(where).slice(0, take)),
    findFirst: ({ where }: { where?: Row } = {}) =>
      Promise.resolve(found(where)[0] ?? null),
  };
}

/** One staff record and the profile that names the person. */
function member(world: GrantWorld, n: number, name: string, record: Row = {}) {
  const tenant_id = (record.tenant_id as string | undefined) ?? TENANT;
  const profile = { id: id('5', n), tenant_id, full_name: name };
  world.rows('profiles').push({ ...profile, phone: '+254700000000' });
  return {
    id: id('6', n),
    tenant_id,
    organization_id: SCHOOL,
    profile_id: profile.id,
    profiles: profile,
    employment_status: 'active',
    deleted_at: null,
    termination_date: null,
    resignation_date: null,
    contract_end_date: null,
    phone: '+254700000000',
    salary: '1000.00',
    ...record,
  };
}

const year = (n: number, start: string, overrides: Row = {}): Row => ({
  id: id('7', n),
  tenant_id: TENANT,
  name: start.slice(0, 4),
  start_date: new Date(`${start}T00:00:00Z`),
  end_date: new Date(`${start.slice(0, 4)}-12-31T00:00:00Z`),
  is_current: false,
  status: 'active',
  ...overrides,
});

/** `table` filters but does not order; the year read asks for newest first. */
function yearTable(rows: Row[]) {
  const newest = (where?: Row) =>
    rows
      .filter((row) => holds(row, where))
      .sort(
        (x, y) =>
          (y.start_date as Date).getTime() - (x.start_date as Date).getTime() ||
          String(y.id).localeCompare(String(x.id)),
      );
  return {
    ...table(rows),
    findMany: ({ where, take }: { where?: Row; take?: number } = {}) =>
      Promise.resolve(newest(where).slice(0, take)),
    findFirst: ({ where }: { where?: Row } = {}) =>
      Promise.resolve(newest(where)[0] ?? null),
  };
}

type Grant = (world: GrantWorld) => unknown;
const administrator =
  (overrides: Row = {}): Grant =>
  (world) =>
    world.grant({
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
      ...overrides,
    });

function setupWorld(): GrantWorld {
  const world = grantWorld();
  world.db.staff = staffTable([
    member(world, 1, 'Amina Otieno'),
    member(world, 2, 'Brian Mwangi', { employment_status: 'probation' }),
    member(world, 3, 'Chao Terminated', { termination_date: PAST }),
    member(world, 4, 'Dalia Removed', { deleted_at: PAST }),
    member(world, 5, 'Esi Sibling', { organization_id: SIBLING }),
    member(world, 6, 'Femi Foreign', { tenant_id: OTHER_TENANT }),
    member(world, 7, 'Gina Contract', { contract_end_date: PAST }),
    member(world, 8, 'Haki Resigned', { employment_status: 'resigned' }),
    member(world, 9, 'Imani Leaving', {
      resignation_date: new Date('2099-01-01T00:00:00Z'),
    }),
  ]);
  world.db.academic_years = yearTable([
    year(1, '2025-01-01'),
    year(2, '2027-01-01', { is_current: true }),
    year(3, '2026-01-01'),
    year(4, '2028-01-01', { tenant_id: OTHER_TENANT }),
  ]);
  return world;
}

let app: INestApplication;
afterEach(() => app?.close());

async function get(
  path: string,
  grant: Grant,
  user: Row = {},
  arrange?: Grant,
) {
  const world = setupWorld();
  grant(world);
  arrange?.(world);
  app = await moduleOver(
    world,
    [PrismaModule, AcademicVersionsModule, Validation],
    user,
  );
  return request(app.getHttpServer()).get(path);
}

const YEARS = '/academic/calendar-years';
const STAFF = '/academic/staff-choices';

const refused: [string, Grant][] = [
  ['no administrator grant', () => undefined],
  ['a grant at a sibling school', administrator({ organization_id: SIBLING })],
  ['a grant of another tenant', administrator({ tenant_id: OTHER_TENANT })],
  ['an ended grant', administrator({ effective_to: PAST })],
  ['a revoked grant', (world) => world.revoke(administrator()(world) as Row)],
];

/** The person's own school is SCHOOL, so a sibling grant is not this school. */
const atSchool: Grant = (world) => {
  Object.assign(world.rows('profiles')[0], { organization_id: SCHOOL });
};

describe.each([YEARS, STAFF])('%s admission', (path) => {
  it.each(refused)('refuses %s', async (_name, grant) => {
    const res = await get(path, grant, {}, atSchool);
    expect(res.status).toBe(403);
  });

  it('refuses an impersonated session', async () => {
    const res = await get(path, administrator(), {
      impersonationSessionId: id('8', 1),
    });
    expect(res.status).toBe(403);
  });

  it.each(['limit=101', 'limit=0', 'after=not-a-uuid', 'organization=x'])(
    'rejects %s',
    async (query) => {
      const res = await get(`${path}?${query}`, administrator());
      expect(res.status).toBe(400);
    },
  );
});

describe('FR-003.b academic year list', () => {
  it("returns this tenant's years newest first, projected", async () => {
    const res = await get(YEARS, administrator());
    expect(res.status).toBe(200);
    expect(res.body.data.map((row: Row) => row.name)).toEqual([
      '2027',
      '2026',
      '2025',
    ]);
    expect(res.body.data[0]).toEqual({
      id: id('7', 2),
      name: '2027',
      start_date: '2027-01-01',
      end_date: '2027-12-31',
      is_current: true,
    });
    expect(res.body.meta).toEqual({
      limit: 50,
      hasMore: false,
      nextCursor: null,
    });
  });

  it('pages with a keyset cursor', async () => {
    const first = await get(`${YEARS}?limit=1`, administrator());
    expect(first.body.meta).toEqual({
      limit: 1,
      hasMore: true,
      nextCursor: id('7', 2),
    });
    const next = await request(app.getHttpServer()).get(
      `${YEARS}?limit=1&after=${id('7', 2)}`,
    );
    expect(next.body.data.map((row: Row) => row.name)).toEqual(['2026']);
  });

  it('answers a cursor of another tenant as a cursor of no row', async () => {
    const foreign = await get(`${YEARS}?after=${id('7', 4)}`, administrator());
    const unknown = await request(app.getHttpServer()).get(
      `${YEARS}?after=${id('7', 9)}`,
    );
    expect(foreign.status).toBe(200);
    expect(foreign.body).toEqual(unknown.body);
    expect(foreign.body.data).toEqual([]);
  });

  it('refuses a school below a group root, as year creation does', async () => {
    const res = await get(YEARS, administrator(), {}, (world) => {
      world.rows('organizations')[0].parent_organization_id = id('2', 8);
    });
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).toContain(
      'ACADEMIC_YEAR_GROUP_TENANT_UNSUPPORTED',
    );
  });
});

describe('FR-001.b staff choices', () => {
  const amina = { id: id('6', 1), display_name: 'Amina Otieno' };
  const brian = { id: id('6', 2), display_name: 'Brian Mwangi' };
  const imani = { id: id('6', 9), display_name: 'Imani Leaving' };

  it('lists only the live staff of the granted school, id and name only', async () => {
    const res = await get(STAFF, administrator(), {}, atSchool);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([amina, brian, imani]);
    expect(res.body.meta).toEqual({
      limit: 50,
      hasMore: false,
      nextCursor: null,
    });
  });

  it('searches by name', async () => {
    const res = await get(`${STAFF}?q=mwan`, administrator(), {}, atSchool);
    expect(res.body.data).toEqual([brian]);
  });

  it('pages with a keyset cursor', async () => {
    const first = await get(`${STAFF}?limit=2`, administrator(), {}, atSchool);
    expect(first.body.meta).toEqual({
      limit: 2,
      hasMore: true,
      nextCursor: brian.id,
    });
    const next = await request(app.getHttpServer()).get(
      `${STAFF}?limit=2&after=${brian.id}`,
    );
    expect(next.body.data).toEqual([imani]);
    expect(next.body.meta.hasMore).toBe(false);
  });

  it.each([3, 5, 6])(
    'answers a cursor outside the school or its live staff (%s) as no row',
    async (n) => {
      const outside = await get(
        `${STAFF}?after=${id('6', n)}`,
        administrator(),
        {},
        atSchool,
      );
      const unknown = await request(app.getHttpServer()).get(
        `${STAFF}?after=${id('6', 0)}`,
      );
      expect(outside.status).toBe(200);
      expect(outside.body).toEqual(unknown.body);
      expect(outside.body.data).toEqual([]);
    },
  );
});

describe('INV-VERIFY-202 the catalogued set-up lists state their paging mode', () => {
  it.each([
    YEARS,
    STAFF,
    `/academic/calendars?academic_year_id=${id('7', 1)}`,
    '/academic/cohorts',
    '/academic/assignments',
  ])('%s answers LIVE_KEYSET', async (path) => {
    const res = await get(path, administrator());
    expect(res.status).toBe(200);
    expect(res.body.pagination).toBe('LIVE_KEYSET');
  });
});
