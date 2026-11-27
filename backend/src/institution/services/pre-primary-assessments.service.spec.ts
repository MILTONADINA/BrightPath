import { Test, TestingModule } from '@nestjs/testing';
import { PrePrimaryAssessmentsService } from './pre-primary-assessments.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('PrePrimaryAssessmentsService', () => {
  let service: PrePrimaryAssessmentsService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';

  const mockPrisma = {
    // SEC-F8-SIB: default caller is tenant-wide staff (role row, no school).
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn() },
    activity_assessments: { count: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrePrimaryAssessmentsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<PrePrimaryAssessmentsService>(
      PrePrimaryAssessmentsService,
    );
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // assessment_date is @db.Date — the 30-day recent-activity lower bound must be
  // a UTC-midnight calendar-date boundary, not a mid-day instant (which would
  // drop the boundary day for UTC+ tenants).
  it('getStats builds the 30-day lower bound at UTC midnight, not a mid-day instant', async () => {
    // Pin the clock to a mid-day instant so the pre-fix code (which used
    // `new Date().setDate(-30)`) would carry a non-zero time-of-day.
    jest.useFakeTimers().setSystemTime(new Date('2026-07-19T13:45:12.000Z'));
    mockPrisma.profiles.findUnique.mockResolvedValue({
      id: userId,
      tenant_id: tenantId,
    });
    // Force a non-UTC tenant timezone so a mid-day instant would visibly differ.
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    mockPrisma.activity_assessments.count
      .mockResolvedValueOnce(5) // totalAssessments
      .mockResolvedValueOnce(2) // recentActivity
      .mockResolvedValueOnce(1) // todayActivities
      .mockResolvedValueOnce(3); // highEngagement

    const result = await service.getStats(userId);

    const recentCall = mockPrisma.activity_assessments.count.mock.calls[1][0];
    const lowerBound: Date = recentCall.where.assessment_date.gte;

    expect(lowerBound).toBeInstanceOf(Date);
    // Must land exactly on UTC midnight (date granularity), not the current
    // time-of-day.
    expect(lowerBound.getUTCHours()).toBe(0);
    expect(lowerBound.getUTCMinutes()).toBe(0);
    expect(lowerBound.getUTCSeconds()).toBe(0);
    expect(lowerBound.getUTCMilliseconds()).toBe(0);
    expect(result).toEqual({
      totalAssessments: 5,
      recentActivity: 2,
      todayActivities: 1,
      highEngagement: 3,
    });
    expect(mockPrisma.activity_assessments.count).toHaveBeenNthCalledWith(3, {
      where: {
        tenant_id: tenantId,
        assessment_date: new Date('2026-07-19T00:00:00.000Z'),
      },
    });
    expect(mockPrisma.activity_assessments.count).toHaveBeenNthCalledWith(4, {
      where: { tenant_id: tenantId, engagement_level: 'high' },
    });

    jest.useRealTimers();
  });
});
