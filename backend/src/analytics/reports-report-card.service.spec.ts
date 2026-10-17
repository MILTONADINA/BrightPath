import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ReportsReportCardService } from './reports-report-card.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ReportsReportCardService', () => {
  let service: ReportsReportCardService;
  let prisma: {
    students: { findFirst: jest.Mock };
    user_roles: { findMany: jest.Mock };
  };

  const dto = { studentId: 'stu-1', termId: 'term-1' };

  beforeEach(() => {
    prisma = {
      students: { findFirst: jest.fn() },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'school-a' }]),
      },
    };
    service = new ReportsReportCardService(prisma as unknown as PrismaService);
  });

  it('throws Forbidden when the authenticated request has no tenant', async () => {
    await expect(service.resolveUrl('user-1', dto)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('throws NotFound when the student is not in the tenant', async () => {
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.resolveUrl('user-1', dto, 'tenant-1', ['admin']),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'stu-1', tenant_id: 'tenant-1', deleted_at: null },
      }),
    );
  });

  it('returns the canonical streaming URL for a tenant-scoped student', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: 'stu-1',
      profile_id: null,
      organization_id: 'school-a',
    });
    const res = await service.resolveUrl('user-1', dto, 'tenant-1', ['admin']);
    expect(res).toEqual({
      url: '/api/v1/report-cards/student/stu-1?termId=term-1',
    });
  });

  it('denies a school-A admin resolving a school-B report-card URL', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: 'stu-1',
      profile_id: null,
      organization_id: 'school-b',
    });

    await expect(
      service.resolveUrl('user-1', dto, 'tenant-1', ['admin']),
    ).rejects.toThrow(/not scoped to that student school/i);
  });
});
