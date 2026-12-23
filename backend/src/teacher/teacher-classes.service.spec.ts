import { Test, TestingModule } from '@nestjs/testing';
import { TeacherClassesService } from './teacher-classes.service';
import { PrismaService } from '../prisma/prisma.service';
import { expectNoPrismaCall } from '../academic/prisma-untouched.spec-helper';

const T = 'tenant-1';

describe('TeacherClassesService.getCurrentTerm', () => {
  let service: TeacherClassesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      terms: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherClassesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(TeacherClassesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('compares term @db.Date bounds against start-of-today so the FINAL local day still matches', async () => {
    // Locks the off-by-one fix: `end_date: { gte: new Date() }` at 14:30Z drops
    // a term whose end_date is today's 00:00Z. start-of-today (UTC midnight)
    // keeps `end_date gte 00:00Z` true, so a term ending today still resolves.
    await service.getCurrentTerm(T);
    const where = prisma.terms.findFirst.mock.calls.at(-1)[0].where;
    const gte: Date = where.end_date.gte;
    const lte: Date = where.start_date.lte;
    expect(gte).toBeInstanceOf(Date);
    // Both bounds share the same start-of-today instant, pinned to UTC midnight.
    expect(gte.getTime()).toBe(lte.getTime());
    expect(gte.getUTCHours()).toBe(0);
    expect(gte.getUTCMinutes()).toBe(0);
    expect(gte.getUTCSeconds()).toBe(0);
    expect(gte.getUTCMilliseconds()).toBe(0);
    // A term ending today (today's UTC midnight) satisfies the `gte` lower bound.
    const todayMidnight = new Date(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(new Date()),
    );
    expect(todayMidnight.getTime()).toBeGreaterThanOrEqual(gte.getTime());
  });
});

// INV-TENANCY-001: Prisma drops an undefined filter, so a missing tenant or
// user id would match another tenant's staff row.
describe('TeacherClassesService staff lookup with a missing id', () => {
  // Behaves like the database: an undefined filter matches every row.
  const rows: Record<string, string>[] = [
    { id: 'foreign-staff', user_id: 'u-other', tenant_id: 'tenant-other' },
    { id: 'own-staff', user_id: 'u-1', tenant_id: T },
  ];
  const findFirst = jest.fn(({ where }: { where: object }) =>
    Promise.resolve(
      rows.find((row) =>
        Object.entries(where).every(
          ([key, v]) => typeof v !== 'string' || row[key] === v,
        ),
      ) ?? null,
    ),
  );
  const prisma = {
    staff: { findFirst },
    timetable_entries: { findMany: jest.fn() },
    user_roles: { findMany: jest.fn() },
  };
  const noTenant = {
    name: 'ForbiddenException',
    message: 'Tenant context required',
  };
  const noUser = {
    name: 'UnauthorizedException',
    message: 'Authenticated actor required',
  };
  let service: TeacherClassesService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherClassesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(TeacherClassesService);
  });

  it.each<['getMyClasses' | 'getStaffIdOrNull' | 'getStaffRecord']>([
    ['getMyClasses'],
    ['getStaffIdOrNull'],
    ['getStaffRecord'],
  ])(
    '%s refuses a missing tenant id or user id before any query',
    async (m) => {
      for (const [args, refusal] of [
        [[], noTenant],
        [['u-other', undefined], noTenant],
        [[undefined, T], noUser],
      ] as const) {
        await expect(
          Reflect.apply(service[m], service, [...args]),
        ).rejects.toMatchObject(refusal);
      }
      expectNoPrismaCall(prisma);
    },
  );
});
