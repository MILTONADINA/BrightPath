import { ForbiddenException } from '@nestjs/common';
import { JssAssessmentsService } from './jss-assessments.service';
import type { PrismaService } from '../../prisma/prisma.service';

function harness(profile: { tenant_id: string | null } | null) {
  const prisma = {
    profiles: { findUnique: jest.fn().mockResolvedValue(profile) },
    jss_practical_assessments: { findMany: jest.fn().mockResolvedValue([]) },
    career_exploration_activities: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  const service = new JssAssessmentsService(prisma as unknown as PrismaService);
  return { prisma, service };
}

describe('JssAssessmentsService caller tenant (INV-TENANCY-001)', () => {
  it('reads only tenant_id from the caller identity row and scopes the list to it', async () => {
    const { prisma, service } = harness({ tenant_id: 'tenant-a' });
    await service.findAllAssessments('user-a', 'Science');
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'user-a' },
      select: { tenant_id: true },
    });
    expect(prisma.jss_practical_assessments.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-a', subject: 'Science' },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  });

  it('scopes career activities to the caller tenant, never another', async () => {
    const { prisma, service } = harness({ tenant_id: 'tenant-b' });
    await service.findAllCareerActivities('user-b');
    const call = prisma.career_exploration_activities.findMany.mock.calls[0][0];
    expect(call.where).toEqual({ tenant_id: 'tenant-b' });
  });

  it('refuses a caller with no tenant before any JSS row is read', async () => {
    const { prisma, service } = harness({ tenant_id: null });
    await expect(service.findAllAssessments('user-x')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.jss_practical_assessments.findMany).not.toHaveBeenCalled();
  });

  it.each<[string, (service: JssAssessmentsService) => Promise<unknown>]>([
    ['findAllAssessments', (service) => service.findAllAssessments('user-x')],
    [
      'createAssessment',
      (service) =>
        service.createAssessment('user-x', {
          name: 'Practical',
          subject: 'Science',
        }),
    ],
    ['getScores', (service) => service.getScores('user-x')],
    [
      'recordScore',
      (service) =>
        service.recordScore('user-x', {
          assessment_id: '00000000-0000-4000-8000-000000000001',
          student_id: '00000000-0000-4000-8000-000000000002',
          score: 10,
        }),
    ],
    [
      'findAllCareerActivities',
      (service) => service.findAllCareerActivities('user-x'),
    ],
    [
      'createCareerActivity',
      (service) =>
        service.createCareerActivity('user-x', {
          name: 'Career visit',
          activity_date: '2026-12-20',
        }),
    ],
    ['getCareerInterests', (service) => service.getCareerInterests('user-x')],
    [
      'recordCareerInterest',
      (service) =>
        service.recordCareerInterest('user-x', { interest: 'Engineering' }),
    ],
  ])(
    '%s preserves the extracted missing-tenant refusal',
    async (_name, action) => {
      for (const profile of [null, { tenant_id: null }]) {
        const { prisma, service } = harness(profile);
        const attempt = action(service);
        await expect(attempt).rejects.toBeInstanceOf(ForbiddenException);
        await expect(attempt).rejects.toThrow('Tenant not found');
        expect(prisma.profiles.findUnique).toHaveBeenCalledTimes(1);
        expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
          where: { id: 'user-x' },
          select: { tenant_id: true },
        });
        expect(
          prisma.jss_practical_assessments.findMany,
        ).not.toHaveBeenCalled();
        expect(
          prisma.career_exploration_activities.findMany,
        ).not.toHaveBeenCalled();
      }
    },
  );
});
