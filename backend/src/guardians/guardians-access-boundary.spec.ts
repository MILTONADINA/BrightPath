import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import {
  assertGuardianMutationScope,
  assertGuardianStudentReadAccess,
  guardianDetailSelect,
  guardianReadWhere,
} from './guardians-access.helper';
import { GuardiansController } from './guardians.controller';
import { GuardiansLinksController } from './guardians-links.controller';
import { GuardiansLinksService } from './guardians-links.service';
import { GuardiansService } from './guardians.service';

const TENANT = 'tenant-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const A_SCOPE = { tenantWide: false, organizationIds: [SCHOOL_A] };
const AB_SCOPE = {
  tenantWide: false,
  organizationIds: [SCHOOL_A, SCHOOL_B],
};
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('guardian capability-paired organization boundary', () => {
  let prisma: any;

  beforeEach(() => {
    prisma = {
      students: { findFirst: jest.fn() },
      guardians: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      staff: { findFirst: jest.fn() },
      student_enrollments: { findMany: jest.fn() },
      timetable_entries: { findFirst: jest.fn() },
      student_guardians: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
      organizations: { count: jest.fn(), findFirst: jest.fn() },
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
  });

  it('does not let ADMIN@A borrow TEACHER@B without a real B teaching relationship', async () => {
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL_B });
    prisma.staff.findFirst.mockResolvedValue({ id: 'teacher-1' });
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        class_section_id: 'class-b',
        class_sections: { class_teacher_id: 'someone-else' },
      },
    ]);
    prisma.timetable_entries.findFirst.mockResolvedValue(null);

    await expect(
      assertGuardianStudentReadAccess(
        prisma,
        TENANT,
        'actor-1',
        [
          { role: UserRole.ADMIN, organization_id: SCHOOL_A },
          { role: UserRole.TEACHER, organization_id: SCHOOL_B },
        ],
        'student-b',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('admits a subject teacher only through an active timetable relationship', async () => {
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL_B });
    prisma.staff.findFirst.mockResolvedValue({ id: 'teacher-1' });
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        class_section_id: 'class-b',
        class_sections: { class_teacher_id: 'someone-else' },
      },
    ]);
    prisma.timetable_entries.findFirst.mockResolvedValue({ id: 'slot-1' });

    await expect(
      assertGuardianStudentReadAccess(
        prisma,
        TENANT,
        'teacher-user',
        [{ role: UserRole.TEACHER, organization_id: SCHOOL_B }],
        'student-b',
      ),
    ).resolves.toBeUndefined();
    expect(prisma.timetable_entries.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: TENANT,
        class_section_id: 'class-b',
        teacher_id: 'teacher-1',
        timetables: {
          is: {
            tenant_id: TENANT,
            organization_id: SCHOOL_B,
            is_active: true,
            academic_years: { is: { tenant_id: TENANT, is_current: true } },
          },
        },
      }),
      select: { id: true },
    });
  });

  it('preserves CLASS_TEACHER implication for the teacher route', async () => {
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL_A });
    prisma.staff.findFirst.mockResolvedValue({ id: 'teacher-1' });
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        class_section_id: 'class-a',
        class_sections: { class_teacher_id: 'teacher-1' },
      },
    ]);

    await expect(
      assertGuardianStudentReadAccess(
        prisma,
        TENANT,
        'teacher-user',
        [{ role: UserRole.CLASS_TEACHER, organization_id: SCHOOL_A }],
        'student-a',
      ),
    ).resolves.toBeUndefined();
    expect(prisma.timetable_entries.findFirst).not.toHaveBeenCalled();
  });

  it('admits a teacher who teaches ANY current-year section of the student, not only the newest', async () => {
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL_A });
    prisma.staff.findFirst.mockResolvedValue({ id: 'teacher-1' });
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        class_section_id: 'elective-newest',
        class_sections: { class_teacher_id: 'someone-else' },
      },
      {
        class_section_id: 'core-older',
        class_sections: { class_teacher_id: 'teacher-1' },
      },
    ]);
    prisma.timetable_entries.findFirst.mockResolvedValue(null);

    await expect(
      assertGuardianStudentReadAccess(
        prisma,
        TENANT,
        'teacher-user',
        [{ role: UserRole.TEACHER, organization_id: SCHOOL_A }],
        'student-a',
      ),
    ).resolves.toBeUndefined();
  });

  it('reads the teaching enrolment of the CURRENT academic year only', async () => {
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL_A });
    prisma.staff.findFirst.mockResolvedValue({ id: 'teacher-1' });
    prisma.student_enrollments.findMany.mockResolvedValue([]);

    await expect(
      assertGuardianStudentReadAccess(
        prisma,
        TENANT,
        'teacher-user',
        [{ role: UserRole.TEACHER, organization_id: SCHOOL_A }],
        'student-a',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.student_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          academic_years: { is: { tenant_id: TENANT, is_current: true } },
        }),
      }),
    );
  });

  it('pages through every current-year enrolment: a teacher of only the 21st section is admitted', async () => {
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL_A });
    prisma.staff.findFirst.mockResolvedValue({ id: 'teacher-1' });
    const others = Array.from({ length: 20 }, (_, i) => ({
      class_section_id: `class-${i}`,
      class_sections: { class_teacher_id: 'someone-else' },
    }));
    prisma.student_enrollments.findMany
      .mockResolvedValueOnce(others)
      .mockResolvedValueOnce([
        {
          class_section_id: 'class-mine',
          class_sections: { class_teacher_id: 'teacher-1' },
        },
      ]);
    prisma.timetable_entries.findFirst.mockResolvedValue(null);

    await expect(
      assertGuardianStudentReadAccess(
        prisma,
        TENANT,
        'teacher-user',
        [{ role: UserRole.TEACHER, organization_id: SCHOOL_A }],
        'student-a',
      ),
    ).resolves.toBeUndefined();
    const calls = prisma.student_enrollments.findMany.mock.calls;
    expect(calls.map(([args]: any[]) => [args.skip, args.take])).toEqual([
      [0, 20],
      [20, 20],
    ]);
    // Offset paging is only sound over a total order: created_at alone can tie,
    // so the id tiebreaker is what keeps pages from overlapping or skipping.
    for (const [args] of calls) {
      expect(args.orderBy).toEqual([{ created_at: 'desc' }, { id: 'asc' }]);
    }
  });

  it('stops paging at the first short page and denies a teacher of none of them', async () => {
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL_A });
    prisma.staff.findFirst.mockResolvedValue({ id: 'teacher-1' });
    prisma.student_enrollments.findMany.mockResolvedValue([
      {
        class_section_id: 'class-x',
        class_sections: { class_teacher_id: 'someone-else' },
      },
    ]);
    prisma.timetable_entries.findFirst.mockResolvedValue(null);

    await expect(
      assertGuardianStudentReadAccess(
        prisma,
        TENANT,
        'teacher-user',
        [{ role: UserRole.TEACHER, organization_id: SCHOOL_A }],
        'student-a',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.student_enrollments.findMany).toHaveBeenCalledTimes(1);
  });

  it('requires an exact parent-to-target-student guardian link', async () => {
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL_A });
    prisma.guardians.findFirst.mockResolvedValueOnce(null);
    const args = [
      prisma,
      TENANT,
      'parent-user',
      [{ role: UserRole.PARENT, organization_id: SCHOOL_A }],
      'student-a',
    ] as const;
    await expect(
      assertGuardianStudentReadAccess(...args),
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.guardians.findFirst.mockResolvedValueOnce({ id: 'guardian-a' });
    await expect(
      assertGuardianStudentReadAccess(...args),
    ).resolves.toBeUndefined();
    expect(prisma.guardians.findFirst).toHaveBeenLastCalledWith({
      where: {
        tenant_id: TENANT,
        user_id: 'parent-user',
        student_guardians: {
          some: { tenant_id: TENANT, student_id: 'student-a' },
        },
      },
      select: { id: true },
    });
  });

  it('filters both a guardian row and its nested student links to school A', () => {
    expect(guardianReadWhere(TENANT, A_SCOPE)).toEqual({
      tenant_id: TENANT,
      student_guardians: {
        some: {
          tenant_id: TENANT,
          students: {
            tenant_id: TENANT,
            deleted_at: null,
            organization_id: { in: [SCHOOL_A] },
          },
        },
      },
    });
    expect(
      (guardianDetailSelect(TENANT, A_SCOPE).student_guardians as any).where,
    ).toEqual({
      tenant_id: TENANT,
      students: {
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: [SCHOOL_A] },
      },
    });
  });

  it('requires authority in every linked school before shared guardian mutation', async () => {
    prisma.guardians.findFirst.mockResolvedValue({
      id: 'guardian-shared',
      student_guardians: [
        { students: { organization_id: SCHOOL_A } },
        { students: { organization_id: SCHOOL_B } },
      ],
    });
    await expect(
      assertGuardianMutationScope(prisma, 'guardian-shared', TENANT, A_SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      assertGuardianMutationScope(prisma, 'guardian-shared', TENANT, AB_SCOPE),
    ).resolves.toBeUndefined();
  });

  it('allows only tenant-wide authority to create or mutate an unlinked guardian', async () => {
    const links = new GuardiansLinksService(prisma);
    const service = new GuardiansService(prisma, links);
    prisma.guardians.findFirst.mockResolvedValue({
      id: 'guardian-unlinked',
      student_guardians: [],
    });
    await expect(
      assertGuardianMutationScope(prisma, 'guardian-unlinked', TENANT, A_SCOPE),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      assertGuardianMutationScope(
        prisma,
        'guardian-unlinked',
        TENANT,
        TENANT_WIDE,
      ),
    ).resolves.toBeUndefined();

    const dto = {
      first_name: 'A',
      last_name: 'Parent',
      phone_primary: '+254700000000',
      user_id: 'foreign-tenant-user',
    } as any;
    await expect(service.create(dto, TENANT, A_SCOPE)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    prisma.guardians.create.mockResolvedValue({ id: 'guardian-new' });
    await service.create(dto, TENANT, TENANT_WIDE);
    expect(prisma.guardians.create.mock.calls[0][0].data).not.toHaveProperty(
      'user_id',
    );
  });

  it('rejects a school-B link target before probing the supplied guardian id', async () => {
    const service = new GuardiansLinksService(prisma);
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.linkToStudent(
        {
          tenant_id: TENANT,
          student_id: 'student-b',
          guardian_id: 'guardian-b',
          relationship: 'guardian' as any,
        },
        A_SCOPE,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'student-b',
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: [SCHOOL_A] },
      },
      select: { id: true },
    });
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });

  it('keeps TEACHER off generic directory/id routes while preserving student relationship access', () => {
    const genericHandlers = [
      GuardiansController.prototype.findAll,
      GuardiansController.prototype.findByPhone,
      GuardiansController.prototype.findOne,
      GuardiansLinksController.prototype.findStudentsByGuardian,
    ];
    for (const handler of genericHandlers) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).not.toContain(
        UserRole.TEACHER,
      );
    }
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        GuardiansController.prototype.findByStudent,
      ),
    ).toContain(UserRole.TEACHER);
  });
});
