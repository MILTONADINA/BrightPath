import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { SecondaryCareerListService } from './secondary-career-list.service';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * R5-14 regression: the Career Counseling page called
 * /institution/secondary/career-assessments (bare list) and /…/stats, which the
 * backend never implemented (only a per-student GET + POST existed). These tests
 * pin the new tenant-scoped list + stats reads against career_assessments.
 */
describe('SecondaryCareerListService (R5-14)', () => {
  let service: SecondaryCareerListService;
  const findUnique = jest.fn();
  const findMany = jest.fn();
  const careerCount = jest.fn();
  const queryRaw = jest.fn();
  const studentsCount = jest.fn();
  const mockPrisma = {
    profiles: { findUnique },
    // SEC-F8: the route-authorizing staff row; tenant-wide keeps tenant reach.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
    },
    career_assessments: { findMany, count: careerCount },
    students: { count: studentsCount },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    $queryRaw: queryRaw,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecondaryCareerListService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(SecondaryCareerListService);
    findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
  });

  afterEach(() => jest.clearAllMocks());

  it('throws when the caller has no tenant', async () => {
    findUnique.mockResolvedValueOnce({ tenant_id: null });
    await expect(service.listCareerAssessments('u1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('listCareerAssessments scopes the query to the caller tenant + clamps take', async () => {
    findMany.mockResolvedValue([]);
    await service.listCareerAssessments('u1', 9999);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-1' },
        take: 200, // clamped
      }),
    );
  });

  it('never forwards a non-finite internal limit to Prisma', async () => {
    findMany.mockResolvedValue([]);
    await service.listCareerAssessments('u1', Number.NaN);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  it('getCareerStats derives unique counseled students + pending follow-ups from full-set DB aggregates', async () => {
    // totalSessions = count without a follow_up_date filter; pendingReviews =
    // count with one. Match on the where shape so the assertion is order-free.
    careerCount.mockImplementation(({ where }: { where: any }) =>
      Promise.resolve('follow_up_date' in where ? 2 : 3),
    );
    // COUNT(DISTINCT) comes back as a Postgres bigint — must be coerced.
    queryRaw.mockResolvedValue([{ students_counseled: 2n }]);
    studentsCount.mockResolvedValue(120);

    const stats = await service.getCareerStats('u1');

    expect(stats).toEqual({
      totalSessions: 3,
      studentsCounseled: 2, // COUNT(DISTINCT student_id), bigint-coerced
      assessmentsDone: 3,
      pendingReviews: 2, // count of future follow-ups
      totalForm4Students: 120,
    });
    // Total sessions = full-set tenant-scoped count (no cap, no findMany).
    expect(careerCount).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1' },
    });
    // Pending reviews = tenant-scoped count of future follow-ups.
    expect(careerCount).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        follow_up_date: { gte: expect.any(Date) },
      },
    });
    // The Form-4 cohort count must exclude soft-deleted (withdrawn/expelled)
    // students so the dashboard stat is not inflated.
    expect(studentsCount).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', deleted_at: null },
    });
  });

  it('getCareerStats counts distinct students DB-side, never via a capped findMany', async () => {
    careerCount.mockResolvedValue(0);
    queryRaw.mockResolvedValue([{ students_counseled: 0n }]);
    studentsCount.mockResolvedValue(0);

    await service.getCareerStats('u1');

    // The distinct-student figure is computed in one DB statement — the old
    // take:5000 career_assessments.findMany + Set path is gone, so an
    // >5000-assessment tenant can no longer be silently truncated.
    expect(findMany).not.toHaveBeenCalled();
    expect(queryRaw).toHaveBeenCalledTimes(1);
    const sql = queryRaw.mock.calls[0][0] as { strings: string[] };
    const text = sql.strings.join(' ');
    expect(text).toContain('COUNT(DISTINCT student_id)');
    expect(text).toContain('career_assessments');
    expect(text).not.toMatch(/LIMIT/i);
  });

  it('getCareerStats propagates a failed student count instead of reporting zero', async () => {
    careerCount.mockResolvedValue(0);
    queryRaw.mockResolvedValue([{ students_counseled: 0n }]);
    const databaseFailure = new Error('student count unavailable');
    studentsCount.mockRejectedValue(databaseFailure);

    await expect(service.getCareerStats('u1')).rejects.toBe(databaseFailure);
  });
});
