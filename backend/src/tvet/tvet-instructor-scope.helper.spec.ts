import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertCompetencyAssessmentTarget,
  assertInstructorAssignedToUnit,
  countInstructorPendingLogbooks,
  countInstructorTrainees,
  findInstructorAssignedUnits,
  isInstructorOnlyCaller,
} from './tvet-instructor-scope.helper';

const TENANT_ID = 'tenant-tagged-a';
const STAFF_ID = 'staff-tagged-instructor';

describe('TVET instructor object scope', () => {
  const prisma = {
    students: { findFirst: jest.fn() },
    competency_units: { findFirst: jest.fn(), findMany: jest.fn() },
    student_program_enrollments: { findFirst: jest.fn() },
    tvet_unit_instructor_assignments: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    user_roles: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
  });

  it('requires unit assignment for instructor and teacher assessment roles', () => {
    expect(
      isInstructorOnlyCaller({ userId: STAFF_ID, roles: ['instructor'] }),
    ).toBe(true);
    expect(
      isInstructorOnlyCaller({
        userId: STAFF_ID,
        roles: ['instructor', 'teacher'],
      }),
    ).toBe(true);
    expect(
      isInstructorOnlyCaller({
        userId: STAFF_ID,
        roles: ['instructor', 'admin'],
      }),
    ).toBe(false);
    expect(
      isInstructorOnlyCaller({ userId: STAFF_ID, roles: ['teacher'] }),
    ).toBe(true);
  });

  it('accepts the instructor only when an active tenant-scoped unit assignment exists', async () => {
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue({
      id: 'assignment-tagged-own',
    });

    await expect(
      assertInstructorAssignedToUnit(
        prisma as never,
        TENANT_ID,
        'unit-tagged-own',
        { userId: STAFF_ID, roles: ['instructor'] },
      ),
    ).resolves.toBeUndefined();
    expect(
      prisma.tvet_unit_instructor_assignments.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT_ID,
        competency_unit_id: 'unit-tagged-own',
        instructor_id: STAFF_ID,
        is_active: true,
      },
      select: { id: true },
    });
  });

  it('forbids an instructor from assessing an unassigned unit', async () => {
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(null);

    await expect(
      assertInstructorAssignedToUnit(
        prisma as never,
        TENANT_ID,
        'unit-tagged-other-instructor',
        { userId: STAFF_ID, roles: ['instructor'] },
      ),
    ).rejects.toEqual(
      new ForbiddenException(
        'You can only assess trainees in your assigned competency units',
      ),
    );
  });

  it('forbids a teacher from assessing an unassigned unit', async () => {
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(null);
    await expect(
      assertInstructorAssignedToUnit(
        prisma as never,
        TENANT_ID,
        'unit-without-tvet-assignment',
        { userId: STAFF_ID, roles: ['teacher'] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      prisma.tvet_unit_instructor_assignments.findFirst,
    ).toHaveBeenCalled();
  });

  it('requires one coherent tenant-owned student, enrollment, unit, and assignment', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: 'student-tagged-own',
      organization_id: 'org-tagged-own',
    });
    prisma.competency_units.findFirst.mockResolvedValue({
      id: 'unit-tagged-own',
      program_id: 'program-tagged-own',
      programs: { organization_id: 'org-tagged-own' },
    });
    prisma.student_program_enrollments.findFirst.mockResolvedValue({
      id: 'enrollment-tagged-own',
      student_id: 'student-tagged-own',
      program_id: 'program-tagged-own',
      programs: { organization_id: 'org-tagged-own' },
    });
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue({
      id: 'assignment-tagged-own',
    });

    await expect(
      assertCompetencyAssessmentTarget(
        prisma as never,
        {
          tenant_id: TENANT_ID,
          student_id: 'student-tagged-own',
          unit_id: 'unit-tagged-own',
          enrollment_id: 'enrollment-tagged-own',
        },
        { userId: STAFF_ID, roles: ['instructor'] },
      ),
    ).resolves.toBeUndefined();
    expect(prisma.students.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'student-tagged-own',
          tenant_id: TENANT_ID,
          deleted_at: null,
        }),
      }),
    );
    expect(prisma.competency_units.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'unit-tagged-own',
          tenant_id: TENANT_ID,
        }),
      }),
    );
    expect(prisma.student_program_enrollments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'enrollment-tagged-own',
          tenant_id: TENANT_ID,
        }),
      }),
    );
    expect(
      prisma.tvet_unit_instructor_assignments.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT_ID,
        competency_unit_id: 'unit-tagged-own',
        instructor_id: STAFF_ID,
        is_active: true,
      },
      select: { id: true },
    });
  });

  it('rejects a real in-tenant enrollment belonging to another trainee', async () => {
    prisma.students.findFirst.mockResolvedValue({
      id: 'student-tagged-own',
      organization_id: 'org-tagged-own',
    });
    prisma.competency_units.findFirst.mockResolvedValue({
      id: 'unit-tagged-own',
      program_id: 'program-tagged-own',
      programs: { organization_id: 'org-tagged-own' },
    });
    prisma.student_program_enrollments.findFirst.mockResolvedValue({
      id: 'enrollment-tagged-other-trainee',
      student_id: 'student-tagged-other',
      program_id: 'program-tagged-own',
      programs: { organization_id: 'org-tagged-own' },
    });

    await expect(
      assertCompetencyAssessmentTarget(
        prisma as never,
        {
          tenant_id: TENANT_ID,
          student_id: 'student-tagged-own',
          unit_id: 'unit-tagged-own',
          enrollment_id: 'enrollment-tagged-other-trainee',
        },
        { userId: STAFF_ID, roles: ['instructor'] },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.tvet_unit_instructor_assignments.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('returns only directly assigned units with tenant scope on both queries', async () => {
    prisma.tvet_unit_instructor_assignments.findMany.mockResolvedValue([
      { competency_unit_id: 'unit-tagged-own' },
    ]);
    prisma.competency_units.findMany.mockResolvedValue([
      { id: 'unit-tagged-own', tag: 'direct-assignment-result' },
    ]);

    const result = await findInstructorAssignedUnits(
      prisma as never,
      TENANT_ID,
      STAFF_ID,
    );

    expect(result).toEqual([
      { id: 'unit-tagged-own', tag: 'direct-assignment-result' },
    ]);
    expect(
      prisma.tvet_unit_instructor_assignments.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT_ID,
          instructor_id: STAFF_ID,
          is_active: true,
          competency_units: { tenant_id: TENANT_ID },
        },
      }),
    );
    expect(prisma.competency_units.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT_ID,
          id: { in: ['unit-tagged-own'] },
        },
      }),
    );
  });

  it('INV-TRUTH-004 applies unit tenant scope before the assignment cap', async () => {
    prisma.tvet_unit_instructor_assignments.findMany.mockImplementation(
      ({ where }) =>
        Promise.resolve(
          where.competency_units
            ? [{ competency_unit_id: 'late-owned-unit' }]
            : Array.from({ length: 100 }, (_, index) => ({
                competency_unit_id: `foreign-unit-${index}`,
              })),
        ),
    );
    prisma.competency_units.findMany.mockImplementation(({ where }) =>
      Promise.resolve(
        where.id.in.includes('late-owned-unit')
          ? [{ id: 'late-owned-unit', tag: 'complete' }]
          : [],
      ),
    );

    const result = await findInstructorAssignedUnits(
      prisma as never,
      TENANT_ID,
      STAFF_ID,
    );

    expect(result).toEqual([{ id: 'late-owned-unit', tag: 'complete' }]);
    expect(prisma.competency_units.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 1 }),
    );
  });

  it('INV-TRUTH-004 exhausts assignment rows before de-duplicating unit ids', async () => {
    const duplicatePage = Array.from({ length: 100 }, (_, index) => ({
      id: `assignment-${index.toString().padStart(3, '0')}`,
      competency_unit_id: 'repeated-unit',
    }));
    prisma.tvet_unit_instructor_assignments.findMany.mockImplementation(
      ({ cursor, distinct }) => {
        // Reproduce Prisma's client-side distinct semantics for the old query:
        // duplicate storage rows consumed take:100 before de-duplication.
        if (distinct) {
          return Promise.resolve([{ competency_unit_id: 'repeated-unit' }]);
        }
        return Promise.resolve(
          cursor
            ? [
                {
                  id: 'assignment-tail',
                  competency_unit_id: 'late-unique-unit',
                },
              ]
            : duplicatePage,
        );
      },
    );
    prisma.competency_units.findMany.mockImplementation(({ where }) =>
      Promise.resolve(
        where.id.in.map((id: string) => ({ id, tag: 'assigned' })),
      ),
    );

    const result = await findInstructorAssignedUnits(
      prisma as never,
      TENANT_ID,
      STAFF_ID,
    );

    expect(result.map(({ id }) => id)).toEqual([
      'repeated-unit',
      'late-unique-unit',
    ]);
    expect(
      prisma.tvet_unit_instructor_assignments.findMany,
    ).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        cursor: { id: duplicatePage[99].id },
        skip: 1,
      }),
    );
  });

  it.each([
    ['trainees', countInstructorTrainees, 41, ['e', 'u', 'a']],
    [
      'pending logbooks',
      countInstructorPendingLogbooks,
      43,
      ['l', 'ia', 'e', 'u', 'a'],
    ],
  ])(
    'scopes the full-set %s count by tenant, instructor, and active assignment',
    async (_label, count, taggedCount, tenantAliases) => {
      prisma.$queryRaw.mockResolvedValue([{ count: taggedCount }]);

      await expect(count(prisma as never, TENANT_ID, STAFF_ID)).resolves.toBe(
        taggedCount,
      );
      const query = prisma.$queryRaw.mock.calls[0][0] as {
        strings: readonly string[];
        values: unknown[];
      };
      const sql = query.strings.join('?');
      expect(sql).toContain('tvet_unit_instructor_assignments');
      expect(sql).toContain('a.instructor_id =');
      expect(sql).toContain('a.is_active = true');
      for (const alias of tenantAliases) {
        expect(sql).toContain(`${alias}.tenant_id =`);
      }
      expect(query.values.filter((value) => value === TENANT_ID)).toHaveLength(
        tenantAliases.length,
      );
      expect(query.values).toContain(STAFF_ID);
    },
  );
});
