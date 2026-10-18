import { NotFoundException } from '@nestjs/common';
import { assertSectionHasCapacity } from './enrollment-capacity-guard';
import { assertSectionsHaveCapacity } from './enrollment-bulk-capacity-guard';
import { assertBulkEnrollmentTargetsInTenant } from './enrollment-bulk-fk-guard';
import { assertEnrollmentTargetsInTenant } from './enrollment-tenant-guard';

describe('enrollment target liveness', () => {
  const activeSection = {
    id: 'section-active',
    grade_level_id: 'grade-active',
    academic_year_id: 'year-active',
  };

  it('single-target guard rejects a retained inactive section row', async () => {
    const classSections = {
      findFirst: jest.fn(async ({ where }: any) =>
        where.is_active === true ? null : activeSection,
      ),
    };
    const prisma = {
      class_sections: classSections,
      students: { findFirst: jest.fn() },
      grade_levels: { findFirst: jest.fn() },
      academic_years: { findFirst: jest.fn() },
    } as never;

    await expect(
      assertEnrollmentTargetsInTenant(prisma, 'tenant-live', {
        classSectionId: 'section-inactive',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(classSections.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ is_active: true }),
      }),
    );
  });

  it('bulk-target guard rejects retained inactive sections', async () => {
    const classSections = {
      findMany: jest.fn(async ({ where }: any) =>
        where.is_active === true ? [] : [activeSection],
      ),
    };
    const prisma = {
      class_sections: classSections,
      students: { findMany: jest.fn().mockResolvedValue([]) },
      grade_levels: { findMany: jest.fn().mockResolvedValue([]) },
      academic_years: { findMany: jest.fn().mockResolvedValue([]) },
    } as never;

    await expect(
      assertBulkEnrollmentTargetsInTenant(prisma, 'tenant-live', {
        classSectionIds: ['section-inactive'],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(classSections.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ is_active: true }),
      }),
    );
  });

  it('capacity guard fails closed when no active section resolves', async () => {
    const classSections = {
      findFirst: jest.fn(async ({ where }: any) =>
        where.is_active === true ? null : { capacity: null },
      ),
    };
    const tx = {
      class_sections: classSections,
      student_enrollments: { count: jest.fn() },
    } as never;

    await expect(
      assertSectionHasCapacity(tx, 'tenant-live', 'section-inactive'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(classSections.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ is_active: true }),
      }),
    );
  });

  it('bulk capacity guard fails closed when an active section is missing', async () => {
    const tx = {
      class_sections: { findMany: jest.fn().mockResolvedValue([]) },
      student_enrollments: { count: jest.fn() },
    } as never;

    await expect(
      assertSectionsHaveCapacity(tx, 'tenant-live', ['section-inactive']),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect((tx as any).class_sections.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ is_active: true }),
      }),
    );
  });

  it('preserves a coherent active section with unlimited capacity', async () => {
    const prisma = {
      class_sections: {
        findFirst: jest.fn().mockResolvedValue(activeSection),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ id: 'student-live' }),
      },
      grade_levels: {
        findFirst: jest.fn().mockResolvedValue({ id: 'grade-active' }),
      },
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({ id: 'year-active' }),
      },
    } as never;
    await expect(
      assertEnrollmentTargetsInTenant(prisma, 'tenant-live', {
        studentId: 'student-live',
        classSectionId: 'section-active',
        gradeLevelId: 'grade-active',
        academicYearId: 'year-active',
      }),
    ).resolves.toBeUndefined();

    const tx = {
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({ capacity: null }),
      },
      student_enrollments: { count: jest.fn() },
    } as never;
    await expect(
      assertSectionHasCapacity(tx, 'tenant-live', 'section-active'),
    ).resolves.toBeUndefined();
    expect((tx as any).student_enrollments.count).not.toHaveBeenCalled();
  });
});
