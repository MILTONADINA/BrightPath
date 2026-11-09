import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { StudentsTranscriptService } from './students-transcript.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StudentsTranscriptService', () => {
  let service: StudentsTranscriptService;

  const tenantWideScope = { tenantWide: true, organizationIds: [] };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    grades: { findMany: jest.fn(), count: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StudentsTranscriptService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(StudentsTranscriptService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns header info for a tenant student', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue({
      first_name: 'Ada',
      middle_name: null,
      last_name: 'Lovelace',
      admission_number: 'ADM-1',
      student_enrollments: [{ class_sections: { name: '6A' } }],
    });

    const info = await service.getInfo('s-1', 'u-1', tenantWideScope);

    expect(mockPrisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 's-1', tenant_id: 't-1', deleted_at: null },
      }),
    );
    expect(info).toEqual({
      name: 'Ada Lovelace',
      admissionNumber: 'ADM-1',
      class: '6A',
      stream: '6A',
    });
  });

  it('rejects a caller without a tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(
      service.getHistory('s-1', 'u-1', tenantWideScope),
    ).rejects.toThrow(ForbiddenException);
  });

  it('404s history for a student outside the tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.getHistory('s-x', 'u-1', tenantWideScope),
    ).rejects.toThrow(NotFoundException);
  });

  it('404s getInfo for a student outside the tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.getInfo('s-x', 'u-1', tenantWideScope),
    ).rejects.toThrow(NotFoundException);
  });

  it('includes middle_name and blanks the section when no enrollment', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue({
      first_name: 'Ada',
      middle_name: 'Byron',
      last_name: 'Lovelace',
      admission_number: 'ADM-2',
      student_enrollments: [],
    });
    const info = await service.getInfo('s-2', 'u-1', tenantWideScope);
    expect(info).toEqual({
      name: 'Ada Byron Lovelace',
      admissionNumber: 'ADM-2',
      class: '',
      stream: '',
    });
  });

  it('returns grade history for a tenant student as one bounded page', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-3' });
    mockPrisma.grades.findMany.mockResolvedValue([{ id: 'g-1' }]);
    mockPrisma.grades.count.mockResolvedValue(1);
    const res = await service.getHistory('s-3', 'u-1', tenantWideScope);
    expect(res).toEqual({
      data: [{ id: 'g-1' }],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
    });
    expect(mockPrisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          student_id: 's-3',
          tenant_id: 't-1',
          deleted_at: null,
          subjects: { is: { tenant_id: 't-1' } },
          terms: { is: { tenant_id: 't-1' } },
          class_sections: { is: { tenant_id: 't-1' } },
        }),
        take: 101,
      }),
    );
  });

  it.each(['getInfo', 'getHistory'] as const)(
    '%s pairs a scoped transcript reader to the student organization',
    async (method) => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      mockPrisma.students.findFirst.mockResolvedValue(null);
      const organizationScope = {
        tenantWide: false,
        organizationIds: ['org-allowed'],
      };

      await expect(
        service[method]('s-other-org', 'u-1', organizationScope),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 's-other-org',
            tenant_id: 't-1',
            deleted_at: null,
            organization_id: { in: ['org-allowed'] },
          },
        }),
      );
    },
  );
});
