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

  /**
   * The teaching relationship is ONE `students.findFirst` (the same predicate
   * the lists use, `taughtByStaff`) after the student's school is read. The
   * row-level semantics (any section, current year only, closed-year
   * timetable) are proved against evaluated rows in
   * school-scoped-resource.guards.spec.ts and student-list-teacher-scope.spec.ts.
   */
  const teacher = (organization: string, taught: boolean) => {
    prisma.students.findFirst
      .mockResolvedValueOnce({ organization_id: organization })
      .mockResolvedValueOnce(taught ? { id: 'student' } : null);
    prisma.staff.findFirst.mockResolvedValue({ id: 'teacher-1' });
  };
  const teachingWhere = () => prisma.students.findFirst.mock.calls[1][0].where;
  const read = (rows: { role: string; organization_id: string }[]) =>
    assertGuardianStudentReadAccess(
      prisma,
      TENANT,
      'teacher-user',
      rows,
      'student-b',
    );

  it('does not let ADMIN@A borrow TEACHER@B without a real B teaching relationship', async () => {
    teacher(SCHOOL_B, false);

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
    expect(teachingWhere()).toMatchObject({
      id: 'student-b',
      tenant_id: TENANT,
      organization_id: SCHOOL_B,
    });
  });

  it('admits a subject teacher through the active current-year timetable predicate', async () => {
    teacher(SCHOOL_B, true);

    await expect(
      read([{ role: UserRole.TEACHER, organization_id: SCHOOL_B }]),
    ).resolves.toBeUndefined();
    const current = { is: { tenant_id: TENANT, is_current: true } };
    expect(teachingWhere().student_enrollments.some).toMatchObject({
      tenant_id: TENANT,
      deleted_at: null,
      academic_years: current,
      class_sections: {
        is: {
          tenant_id: TENANT,
          OR: [
            { class_teacher_id: 'teacher-1' },
            {
              timetable_entries: {
                some: {
                  tenant_id: TENANT,
                  teacher_id: 'teacher-1',
                  timetables: {
                    is: {
                      tenant_id: TENANT,
                      organization_id: SCHOOL_B,
                      is_active: true,
                      academic_years: current,
                    },
                  },
                },
              },
            },
          ],
        },
      },
    });
  });

  it('preserves CLASS_TEACHER implication for the teacher route', async () => {
    teacher(SCHOOL_A, true);

    await expect(
      read([{ role: UserRole.CLASS_TEACHER, organization_id: SCHOOL_A }]),
    ).resolves.toBeUndefined();
    expect(teachingWhere().organization_id).toBe(SCHOOL_A);
  });

  it('matches ANY current-year section of the student, not only the newest (a `some` over enrolments)', async () => {
    teacher(SCHOOL_A, true);

    await expect(
      read([{ role: UserRole.TEACHER, organization_id: SCHOOL_A }]),
    ).resolves.toBeUndefined();
    expect(Object.keys(teachingWhere().student_enrollments)).toEqual(['some']);
  });

  it('denies a teacher the predicate does not match', async () => {
    teacher(SCHOOL_A, false);

    await expect(
      read([{ role: UserRole.TEACHER, organization_id: SCHOOL_A }]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('decides the relationship in one query: no enrolment page loop, no per-section query', async () => {
    teacher(SCHOOL_A, false);

    await expect(
      read([{ role: UserRole.TEACHER, organization_id: SCHOOL_A }]),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.students.findFirst).toHaveBeenCalledTimes(2);
    expect(prisma.student_enrollments.findMany).not.toHaveBeenCalled();
    expect(prisma.timetable_entries.findFirst).not.toHaveBeenCalled();
  });

  it('denies a teacher with no staff row in the student school without any teaching query', async () => {
    prisma.students.findFirst.mockResolvedValueOnce({
      organization_id: SCHOOL_A,
    });
    prisma.staff.findFirst.mockResolvedValue(null);

    await expect(
      read([{ role: UserRole.TEACHER, organization_id: SCHOOL_A }]),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.students.findFirst).toHaveBeenCalledTimes(1);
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
