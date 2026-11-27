import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UniversityExamPeriodLifecycleService } from './university-exam-period-lifecycle.service';

jest.mock('../common/organization-scope.helper', () => ({
  assertTenantWideOrganizationScope: jest.fn(),
}));
jest.mock('./university-exam-period-window.helper', () => ({
  assertPublishable: jest.fn(),
  assertWindowOrdered: jest.fn(),
}));

describe('UniversityExamPeriodLifecycleService.publish race', () => {
  it('conflicts when another version of the period is already published', async () => {
    const period = { id: 'period-1', status: 'draft' };
    const prisma = {
      university_exam_periods: {
        findFirst: jest.fn().mockResolvedValue(period),
        updateMany: jest
          .fn()
          .mockRejectedValue(
            new Prisma.PrismaClientKnownRequestError('dup', {
              code: 'P2002',
              clientVersion: 'test',
            }),
          ),
      },
    };
    const service = new UniversityExamPeriodLifecycleService(prisma as never);
    await expect(
      service.publish(
        {
          tenantId: 'tenant-1',
          organizationScope: { tenantWide: true, organizationIds: [] },
        } as never,
        'period-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
