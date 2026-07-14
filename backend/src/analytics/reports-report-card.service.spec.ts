import { NotFoundException } from '@nestjs/common';
import { ReportsReportCardService } from './reports-report-card.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ReportsReportCardService', () => {
  let service: ReportsReportCardService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    students: { findFirst: jest.Mock };
  };

  const dto = { studentId: 'stu-1', termId: 'term-1' };

  beforeEach(() => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      students: { findFirst: jest.fn() },
    };
    service = new ReportsReportCardService(prisma as unknown as PrismaService);
  });

  it('throws NotFound when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.resolveUrl('user-1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('throws NotFound when the student is not in the tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(service.resolveUrl('user-1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'stu-1', tenant_id: 'tenant-1', deleted_at: null },
      select: { id: true },
    });
  });

  it('returns the canonical streaming URL for a tenant-scoped student', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
    const res = await service.resolveUrl('user-1', dto);
    expect(res).toEqual({
      url: '/api/v1/report-cards/student/stu-1?termId=term-1',
    });
  });
});
