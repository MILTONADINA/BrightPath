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
  const studentsCount = jest.fn();
  const mockPrisma = {
    profiles: { findUnique },
    career_assessments: { findMany },
    students: { count: studentsCount },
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

  it('getCareerStats derives unique counseled students + pending follow-ups', async () => {
    const future = new Date(Date.now() + 86_400_000);
    findMany.mockResolvedValue([
      { student_id: 's1', follow_up_date: future },
      { student_id: 's1', follow_up_date: null },
      { student_id: 's2', follow_up_date: future },
    ]);
    studentsCount.mockResolvedValue(120);

    const stats = await service.getCareerStats('u1');

    expect(stats).toEqual({
      totalSessions: 3,
      studentsCounseled: 2, // s1 + s2, deduped
      assessmentsDone: 3,
      pendingReviews: 2, // two future follow-ups
      totalForm4Students: 120,
    });
    // The career-assessment read must be tenant-scoped.
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
    );
    // The Form-4 cohort count must exclude soft-deleted (withdrawn/expelled)
    // students so the dashboard stat is not inflated.
    expect(studentsCount).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', deleted_at: null },
    });
  });

  it('getCareerStats does not throw if the student count fails', async () => {
    findMany.mockResolvedValue([]);
    studentsCount.mockRejectedValue(new Error('no grade model'));
    const stats = await service.getCareerStats('u1');
    expect(stats.totalForm4Students).toBe(0);
  });
});
