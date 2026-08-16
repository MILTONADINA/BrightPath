import { Test, TestingModule } from '@nestjs/testing';
import { AlumniEventsService } from './alumni-events.service';
import { PrismaService } from '../prisma/prisma.service';

const T = 'tenant-1';

describe('AlumniEventsService — @db.Date upcoming boundary', () => {
  let service: AlumniEventsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      alumni_events: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      alumni: { count: jest.fn().mockResolvedValue(0) },
      alumni_contributions: {
        aggregate: jest.fn().mockResolvedValue({ _sum: {}, _count: 0 }),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
    };
    prisma.alumni.groupBy = jest.fn().mockResolvedValue([]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlumniEventsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AlumniEventsService);
  });

  afterEach(() => jest.clearAllMocks());

  // Locking test for the @db.Date off-by-one fix: event_date is a calendar date
  // stored at UTC midnight, so an "upcoming" filter must use the start of the
  // tenant-local day (which INCLUDES today's events), not the current INSTANT
  // `new Date()` (which would exclude an event dated today once the clock passes
  // midnight). With a UTC tenant the gte boundary sits exactly at UTC midnight.
  it('findAllEvents({ upcoming }) filters from start-of-tenant-day, including today', async () => {
    await service.findAllEvents(T, { upcoming: true });
    const where = prisma.alumni_events.findMany.mock.calls.at(-1)[0].where;
    const gte: Date = where.event_date.gte;
    expect(gte).toBeInstanceOf(Date);
    expect(gte.getUTCHours()).toBe(0);
    expect(gte.getUTCMinutes()).toBe(0);
    expect(gte.getUTCSeconds()).toBe(0);
    expect(gte.getUTCMilliseconds()).toBe(0);
    expect(prisma.tenants.findUnique).toHaveBeenCalled();
  });

  it('getAlumniStats counts upcoming events from start-of-tenant-day', async () => {
    await service.getAlumniStats(T);
    const upcomingCall = prisma.alumni_events.count.mock.calls.at(-1)[0];
    const gte: Date = upcomingCall.where.event_date.gte;
    expect(gte.getUTCHours()).toBe(0);
    expect(gte.getUTCMilliseconds()).toBe(0);
  });
});
