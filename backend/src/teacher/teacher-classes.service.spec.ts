import { Test, TestingModule } from '@nestjs/testing';
import { TeacherClassesService } from './teacher-classes.service';
import { PrismaService } from '../prisma/prisma.service';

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
