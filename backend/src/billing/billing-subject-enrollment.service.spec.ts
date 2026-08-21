import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { BillingSubjectEnrollmentService } from './billing-subject-enrollment.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';
const S = 'student-1';

describe('BillingSubjectEnrollmentService', () => {
  let service: BillingSubjectEnrollmentService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    students: { findFirst: jest.Mock };
    subject_catalog: { findMany: jest.Mock };
    student_subject_enrollments: {
      findMany: jest.Mock;
      createMany: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: { findFirst: jest.fn().mockResolvedValue({ id: S }) },
      subject_catalog: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { subject_code: 'MATH' },
            { subject_code: 'ENG' },
          ]),
      },
      student_subject_enrollments: {
        findMany: jest.fn().mockResolvedValue([{ subject_code: 'ENG' }]),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingSubjectEnrollmentService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingSubjectEnrollmentService);
  });

  afterEach(() => jest.clearAllMocks());

  it('enrolls only missing core subjects (idempotent), tenant from JWT', async () => {
    const res = await service.autoEnrollCore(U, S);
    expect(prisma.students.findFirst.mock.calls[0][0].where).toEqual({
      id: S,
      tenant_id: T,
      deleted_at: null,
    });
    expect(prisma.subject_catalog.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      is_core: true,
    });
    const created =
      prisma.student_subject_enrollments.createMany.mock.calls[0][0].data;
    expect(created).toEqual([
      { tenant_id: T, student_id: S, subject_code: 'MATH' },
    ]);
    expect(res).toEqual({ success: true, enrolled: 1, skipped: 1 });
  });

  it('skips the insert when all core subjects are already enrolled', async () => {
    prisma.student_subject_enrollments.findMany.mockResolvedValueOnce([
      { subject_code: 'MATH' },
      { subject_code: 'ENG' },
    ]);
    const res = await service.autoEnrollCore(U, S);
    expect(
      prisma.student_subject_enrollments.createMany,
    ).not.toHaveBeenCalled();
    expect(res).toEqual({ success: true, enrolled: 0, skipped: 2 });
  });

  it('INV-TRUTH-004 exhausts core-subject pages before filtering enrolled codes', async () => {
    const firstPage = Array.from({ length: 200 }, (_, index) => ({
      id: `core-${index}`,
      subject_code: `CORE-${index}`,
    }));
    prisma.subject_catalog.findMany.mockImplementation(async (args) => {
      if (args.orderBy?.id !== 'asc') return firstPage;
      return args.cursor
        ? [{ id: 'late-core', subject_code: 'CORE-LATE' }]
        : firstPage;
    });
    prisma.student_subject_enrollments.findMany.mockResolvedValue(
      firstPage.map(({ subject_code }) => ({ subject_code })),
    );

    const result = await service.autoEnrollCore(U, S);

    expect(
      prisma.student_subject_enrollments.createMany.mock.calls[0][0].data,
    ).toEqual([{ tenant_id: T, student_id: S, subject_code: 'CORE-LATE' }]);
    expect(result).toEqual({ success: true, enrolled: 1, skipped: 200 });
  });

  it('404s a student outside the caller tenant', async () => {
    prisma.students.findFirst.mockResolvedValueOnce(null);
    await expect(service.autoEnrollCore(U, 'other')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    await expect(service.autoEnrollCore(U, S)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
