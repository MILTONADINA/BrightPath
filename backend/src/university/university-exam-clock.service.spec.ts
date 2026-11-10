import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityExamClockService } from './university-exam-clock.service';
import { EXAM_CLOCK_SOURCE } from './university-exam-clock.helper';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityExamClockService', () => {
  let service: UniversityExamClockService;
  let prisma: any;
  const context = universityTestContext('t1', 'u1');

  beforeEach(async () => {
    prisma = { tenants: { findFirst: jest.fn() } };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamClockService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(UniversityExamClockService);
  });

  afterEach(() => jest.clearAllMocks());

  it('WIRE-EXAM-CLOCK-SOURCE stamps server_utc provenance from the tenant timezone', async () => {
    prisma.tenants.findFirst.mockResolvedValue({ timezone: 'Africa/Lagos' });

    const clock = await service.currentClock(context);

    expect(prisma.tenants.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 't1' } }),
    );
    expect(clock.clock_source).toBe(EXAM_CLOCK_SOURCE);
    expect(clock.clock_timezone).toBe('Africa/Lagos');
    expect(clock.calendar_id).toBe('gregorian');
    expect(clock.registered_instant).toBeInstanceOf(Date);
    // Lagos is UTC+01:00 with no DST; local wall time keeps whole seconds.
    expect(clock.registered_local_time.getTime()).toBe(
      Math.floor(clock.registered_instant.getTime() / 1000) * 1000 +
        60 * 60 * 1000,
    );
  });

  it('WIRE-EXAM-CLOCK-SOURCE refuses when the tenant is not found', async () => {
    prisma.tenants.findFirst.mockResolvedValue(null);
    await expect(service.currentClock(context)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
