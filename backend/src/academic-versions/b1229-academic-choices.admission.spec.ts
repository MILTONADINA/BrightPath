import type { ExecutionContext, INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AcademicYearsService } from '../academic/academic-years.service';
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  STAFF,
  TENANT_A,
  TENANT_B,
  grantStoreFake,
  matches,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicVersionsModule } from './academic-versions.module';

/**
 * B1229-AC1 and B1229-AC2 (feature 31 FR-005.b): the server's own lists of
 * academic years and staff. Real controllers, SchoolCapabilityGuard,
 * validation and service over HTTP; only the session (SupabaseGuard) and the
 * rows are synthetic. The rows are filtered by the where-clause the service
 * sends, so a missing tenant or school predicate shows.
 */
type Row = Record<string, unknown>;
type Args = { where?: Record<string, unknown>; take?: number };

const id = (n: number) =>
  `d0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const table = (rows: Row[]) =>
  jest.fn(({ where, take }: Args) =>
    Promise.resolve(
      rows
        .filter((row) => matches(row, where))
        .sort((a, b) => String(a.id).localeCompare(String(b.id)))
        .slice(0, take),
    ),
  );
const year = (n: number, tenant = TENANT_A): Row => ({
  id: id(n),
  tenant_id: tenant,
  name: `Year ${n}`,
  start_date: new Date('2027-01-01'),
  end_date: new Date('2027-12-31'),
});
const calendar = (n: number, yearId: string, over: Row = {}): Row => ({
  id: id(100 + n),
  tenant_id: TENANT_A,
  organization_id: SCHOOL_A,
  academic_year_id: yearId,
  version_no: n,
  status: 'published',
  ...over,
});
const member = (n: number, over: Row = {}): Row => ({
  id: id(200 + n),
  tenant_id: TENANT_A,
  organization_id: SCHOOL_A,
  deleted_at: null,
  employment_status: 'active',
  termination_date: null,
  resignation_date: null,
  contract_end_date: null,
  staff_number: `S-${n}`,
  national_id: 'never-returned',
  users: { first_name: 'Amina', last_name: `Otieno ${n}` },
  ...over,
});

const YEARS = [year(1), year(2), year(3, TENANT_B)];
const CALENDARS = [
  calendar(1, id(1), { status: 'superseded' }),
  calendar(2, id(1)),
  calendar(3, id(2), { organization_id: SCHOOL_A2 }),
  calendar(4, id(2), { status: 'draft' }),
];
const STAFF_ROWS = [
  member(1),
  member(2, { organization_id: SCHOOL_A2 }),
  member(3, { tenant_id: TENANT_B }),
  member(4, { deleted_at: new Date('2026-01-01') }),
  member(5),
  member(6, {
    users: { tenant_id: TENANT_B, first_name: 'Other', last_name: 'Tenant' },
  }),
];

describe('B1229 academic choice lists on a school grant', () => {
  let app: INestApplication;
  let store: ReturnType<typeof grantStoreFake>;
  const db = {
    $queryRaw: jest.fn().mockResolvedValue([{ id: SCHOOL_A }]),
    academic_years: { findMany: table(YEARS) },
    academic_calendar_versions: { findMany: table(CALENDARS) },
    staff: { findMany: table(STAFF_ROWS) },
    // The school date the staff list judges ended employment on.
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
  };
  const prisma = new PrismaService();

  beforeAll(async () => {
    const meta = (key: string) =>
      Reflect.getMetadata(key, AcademicVersionsModule) as Type<unknown>[];
    const module = await Test.createTestingModule({
      controllers: meta('controllers'),
      providers: [
        ...meta('providers'),
        AcademicYearsService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: STAFF,
            tenant_id: TENANT_A,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterAll(async () => app.close());

  beforeEach(() => {
    store = grantStoreFake();
    Object.assign(prisma, store, db);
    // The grant holder's profile at the granted school.
    Object.assign(prisma, {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: TENANT_A,
          organization_id: SCHOOL_A,
          school_id: null,
        }),
      },
    });
  });

  const get = (path: string) => request(app.getHttpServer()).get(path);
  const grant = (role: string) =>
    seedGrant(store, { principal_id: STAFF, role, granted_by: ADMIN });
  const YEARS_PATH = '/academic/calendar-years';
  const STAFF_PATH = '/academic/assignments/staff-choices';

  it('B1229-AC1: years carry only this school’s published calendar', async () => {
    grant('school_administrator');
    const response = await get(YEARS_PATH);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [
        {
          id: id(1),
          name: 'Year 1',
          start_date: '2027-01-01',
          end_date: '2027-12-31',
          published_calendar: { id: id(102), version_no: 2 },
        },
        {
          id: id(2),
          name: 'Year 2',
          start_date: '2027-01-01',
          end_date: '2027-12-31',
          published_calendar: null,
        },
      ],
      pagination: 'LIVE_KEYSET',
      meta: { limit: 25, hasMore: false, nextCursor: null },
    });
  });

  it('B1229-AC1: pages by cursor and refuses more than 100 rows', async () => {
    grant('school_administrator');
    const first = await get(`${YEARS_PATH}?limit=1`);
    expect(first.body.meta).toEqual({
      limit: 1,
      hasMore: true,
      nextCursor: id(1),
    });
    const next = await get(`${YEARS_PATH}?limit=1&cursor=${id(1)}`);
    expect(next.body.data.map((row: Row) => row.id)).toEqual([id(2)]);
    expect((await get(`${YEARS_PATH}?limit=101`)).status).toBe(400);
  });

  it('B1229-AC2: staff of this school, as id, staff number and name only', async () => {
    grant('school_administrator');
    const response = await get(STAFF_PATH);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [
        { id: id(201), staff_number: 'S-1', name: 'Amina Otieno 1' },
        { id: id(205), staff_number: 'S-5', name: 'Amina Otieno 5' },
        // A user row of another tenant lends no name.
        { id: id(206), staff_number: 'S-6', name: 'Name unavailable' },
      ],
      pagination: 'LIVE_KEYSET',
      meta: { limit: 25, hasMore: false, nextCursor: null },
    });
  });

  it.each([YEARS_PATH, STAFF_PATH])(
    'B1229-AC1/AC2: %s refuses no grant and a teacher grant',
    async (path) => {
      expect((await get(path)).status).toBe(403);
      grant('teacher');
      expect((await get(path)).status).toBe(403);
    },
  );
});
