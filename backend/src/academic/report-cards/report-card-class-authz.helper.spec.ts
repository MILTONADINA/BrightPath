import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { APP_ROLES, type AppRole } from '../../auth/app-roles';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertReportCardClassAccess,
  assertReportCardStudentAccess,
} from './report-card-class-authz.helper';
import { staffedAt } from '../../teacher/teaching-assignee.spec-helper';

/**
 * Bulk report cards expose a whole class roster's grades, so this helper is the
 * only thing standing between a teacher and another teacher's class. It grants
 * through FOUR independent paths (section homeroom, parent-class homeroom,
 * timetable entry, subject assignment) and every one of them was untested.
 *
 * Note the two id spaces: class_teacher_id and timetable_entries.teacher_id
 * hold a STAFF id, while class_subjects.teacher_id holds a USER id. Mixing them
 * up silently denies a legitimate teacher or, worse, matches the wrong person,
 * so each path is asserted with distinctly tagged ids.
 */
describe('assertReportCardClassAccess', () => {
  const TENANT = 'tenant-1';
  const SECTION = 'section-1';
  const PARENT_CLASS = 'class-1';
  const USER = 'user-teacher';
  const STAFF = 'staff-teacher';

  type Mock = {
    class_sections: { findFirst: jest.Mock };
    staff: { findFirst: jest.Mock };
    classes: { findFirst: jest.Mock };
    timetable_entries: { findFirst: jest.Mock };
    class_subjects: { findFirst: jest.Mock };
    subject_assignments: { findFirst: jest.Mock };
    student_enrollments: { findFirst: jest.Mock };
    terms: { findFirst: jest.Mock };
    students: { findFirst: jest.Mock };
    guardians: { findFirst: jest.Mock };
    user_roles: { findMany: jest.Mock };
  };

  const makePrisma = (over: Partial<Record<keyof Mock, unknown>> = {}) =>
    staffedAt(
      {
        class_sections: {
          findFirst: jest.fn().mockResolvedValue({
            id: SECTION,
            class_id: PARENT_CLASS,
            class_teacher_id: 'staff-somebody-else',
            classes: { organization_id: 'org-a' },
            programs: null,
          }),
        },
        staff: { findFirst: jest.fn().mockResolvedValue({ id: STAFF }) },
        classes: {
          findFirst: jest.fn().mockResolvedValue({
            class_teacher_id: 'staff-somebody-else',
          }),
        },
        timetable_entries: { findFirst: jest.fn().mockResolvedValue(null) },
        class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
        subject_assignments: { findFirst: jest.fn().mockResolvedValue(null) },
        student_enrollments: {
          // Behaves like the real table: rows exist, and term_id is NULL on every
          // one of them because no enrollment writer sets it. A query that
          // filters on term_id therefore matches nothing — which is exactly the
          // production defect this mock now reproduces instead of hiding.
          findFirst: jest.fn((args: { where?: Record<string, unknown> }) =>
            Promise.resolve(
              args?.where && 'term_id' in args.where
                ? null
                : { class_section_id: SECTION },
            ),
          ),
        },
        terms: {
          findFirst: jest.fn().mockResolvedValue({ academic_year_id: 'ay-1' }),
        },
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            profile_id: null,
            organization_id: 'org-a',
          }),
        },
        guardians: { findFirst: jest.fn().mockResolvedValue(null) },
        user_roles: {
          findMany: jest.fn().mockResolvedValue([
            { role: 'admin', organization_id: null },
            { role: 'school_admin', organization_id: null },
            { role: 'principal', organization_id: null },
            { role: 'teacher', organization_id: null },
          ]),
        },
        ...over,
      },
      'org-a',
    ) as unknown as PrismaService & Mock;

  const call = (prisma: PrismaService, roles: AppRole[]) =>
    assertReportCardClassAccess(prisma, TENANT, SECTION, USER, roles);

  it('404s an unknown or cross-tenant section before any authorization work', async () => {
    const prisma = makePrisma({
      class_sections: { findFirst: jest.fn().mockResolvedValue(null) },
    });

    await expect(call(prisma, [APP_ROLES.ADMIN as AppRole])).rejects.toThrow(
      NotFoundException,
    );
    // A foreign section id must not even reveal whether the caller could have
    // been authorized for it.
    expect((prisma as unknown as Mock).staff.findFirst).not.toHaveBeenCalled();
  });

  it('scopes the section lookup to the caller tenant', async () => {
    const prisma = makePrisma();
    await call(prisma, [APP_ROLES.ADMIN as AppRole]);
    expect(
      (prisma as unknown as Mock).class_sections.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: SECTION, tenant_id: TENANT },
      }),
    );
  });

  it.each([APP_ROLES.ADMIN, APP_ROLES.SCHOOL_ADMIN, APP_ROLES.PRINCIPAL])(
    'allows %s tenant-wide without consulting any teaching assignment',
    async (role) => {
      const prisma = makePrisma();

      await expect(call(prisma, [role as AppRole])).resolves.toBeUndefined();

      expect(
        (prisma as unknown as Mock).timetable_entries.findFirst,
      ).not.toHaveBeenCalled();
      expect(
        (prisma as unknown as Mock).class_subjects.findFirst,
      ).not.toHaveBeenCalled();
    },
  );

  it.each([APP_ROLES.DEPUTY_ACADEMICS, APP_ROLES.DIRECTOR_OF_STUDIES])(
    'allows same-school academic specialist %s without teaching assignment',
    async (role) => {
      const prisma = makePrisma({
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ role, organization_id: 'org-a' }]),
        },
      });

      await expect(call(prisma, [role as AppRole])).resolves.toBeUndefined();
    },
  );

  it('denies an academic specialist whose role row belongs to another school', async () => {
    const prisma = makePrisma({
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: APP_ROLES.DEPUTY_ACADEMICS, organization_id: 'org-b' },
          ]),
      },
    });

    await expect(
      call(prisma, [APP_ROLES.DEPUTY_ACADEMICS as AppRole]),
    ).rejects.toThrow(/not scoped to that class school/i);
  });

  it('denies an admin whose authorizing row belongs to another school', async () => {
    const prisma = makePrisma({
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'org-b' }]),
      },
    });

    await expect(call(prisma, [APP_ROLES.ADMIN as AppRole])).rejects.toThrow(
      /not scoped to that class school/i,
    );
  });

  it('forbids a non-teaching role outright', async () => {
    const prisma = makePrisma();
    // A nurse/bursar/parent has no teaching relationship to reason about.
    await expect(call(prisma, ['nurse' as AppRole])).rejects.toThrow(
      ForbiddenException,
    );
    expect((prisma as unknown as Mock).staff.findFirst).not.toHaveBeenCalled();
  });

  it('allows the section homeroom teacher (matched on STAFF id)', async () => {
    const prisma = makePrisma({
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({
          id: SECTION,
          class_id: PARENT_CLASS,
          class_teacher_id: STAFF,
          classes: { organization_id: 'org-a' },
          programs: null,
        }),
      },
    });

    await expect(
      call(prisma, [APP_ROLES.TEACHER as AppRole]),
    ).resolves.toBeUndefined();
    // Matched before any further lookup.
    expect(
      (prisma as unknown as Mock).timetable_entries.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('allows the PARENT-CLASS homeroom teacher when the section has none', async () => {
    const prisma = makePrisma({
      classes: {
        findFirst: jest.fn().mockResolvedValue({ class_teacher_id: STAFF }),
      },
    });

    await expect(
      call(prisma, [APP_ROLES.TEACHER as AppRole]),
    ).resolves.toBeUndefined();
  });

  it('allows a teacher who has a timetable entry for the section', async () => {
    const prisma = makePrisma({
      timetable_entries: {
        findFirst: jest.fn().mockResolvedValue({ id: 'tt-1' }),
      },
    });

    await expect(
      call(prisma, [APP_ROLES.TEACHER as AppRole]),
    ).resolves.toBeUndefined();
    expect(
      (prisma as unknown as Mock).timetable_entries.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          class_section_id: SECTION,
          // timetable_entries.teacher_id is a STAFF id.
          teacher_id: STAFF,
        }),
      }),
    );
  });

  it('allows a teacher assigned to a subject in the section (matched on USER id)', async () => {
    const prisma = makePrisma({
      class_subjects: {
        findFirst: jest.fn().mockResolvedValue({ id: 'cs-1' }),
      },
    });

    await expect(
      call(prisma, [APP_ROLES.TEACHER as AppRole]),
    ).resolves.toBeUndefined();
    expect(
      (prisma as unknown as Mock).class_subjects.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          class_section_id: SECTION,
          // class_subjects.teacher_id is a USER id, not a staff id.
          teacher_id: USER,
        }),
      }),
    );
  });

  it('recognizes the canonical subject-assignment writer', async () => {
    const prisma = makePrisma({
      subject_assignments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'assignment-1' }),
      },
    });

    await expect(
      assertReportCardClassAccess(
        prisma,
        TENANT,
        SECTION,
        USER,
        [APP_ROLES.TEACHER as AppRole],
        'term-1',
      ),
    ).resolves.toBeUndefined();
    expect(
      (prisma as unknown as Mock).subject_assignments.findFirst,
    ).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        teacher_user_id: USER,
        class_id: PARENT_CLASS,
        is_active: { not: false },
        academic_year_id: 'ay-1',
      },
      select: { id: true },
    });
  });

  it('forbids a teacher with no relationship to the section', async () => {
    const prisma = makePrisma();

    await expect(call(prisma, [APP_ROLES.TEACHER as AppRole])).rejects.toThrow(
      /only access report cards for classes you teach/,
    );
  });

  it('forbids a teacher who has no staff row, without crashing on the null', async () => {
    // A user carrying the teacher role but no staff record must be denied, not
    // matched against a null id and not throw a TypeError.
    const prisma = makePrisma({
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({
          id: SECTION,
          class_id: PARENT_CLASS,
          class_teacher_id: null,
        }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({ class_teacher_id: null }),
      },
    });

    await expect(call(prisma, [APP_ROLES.TEACHER as AppRole])).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('does not let a null class_teacher_id authorize a staffless caller', async () => {
    // null === null must never read as "this is my class".
    const prisma = makePrisma({
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({
          id: SECTION,
          class_id: null,
          class_teacher_id: null,
        }),
      },
    });

    await expect(call(prisma, [APP_ROLES.TEACHER as AppRole])).rejects.toThrow(
      ForbiddenException,
    );
  });

  describe('single-student report access', () => {
    const studentCall = (prisma: PrismaService, roles: AppRole[]) =>
      assertReportCardStudentAccess(
        prisma,
        TENANT,
        'student-1',
        'term-1',
        USER,
        roles,
      );

    it('denies an unrelated teacher before report generation', async () => {
      const prisma = makePrisma();
      await expect(
        studentCall(prisma, [APP_ROLES.TEACHER as AppRole]),
      ).rejects.toThrow(/classes you teach/);
      expect(
        (prisma as unknown as Mock).student_enrollments.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          student_id: 'student-1',
          // Joined through the TERM'S ACADEMIC YEAR. Asserting term_id here is
          // what pinned the unconditional-deny bug in place.
          academic_year_id: 'ay-1',
          deleted_at: null,
        },
        orderBy: { created_at: 'desc' },
        select: { class_section_id: true },
      });
    });

    it('REGRESSION: admits the class teacher even though every enrollment row has term_id NULL', async () => {
      // student_enrollments.term_id is `String?` and no writer populates it —
      // not enrollments-mutations, not transfer/promotion/bulk, not
      // students-create-helpers, and CreateEnrollmentDto has no such field.
      // Filtering the authorizing lookup on it denied EVERY teacher access to
      // EVERY student's report card in EVERY tenant, and the previous mock hid
      // that by returning a row unconditionally.
      const prisma = makePrisma({
        class_subjects: {
          findFirst: jest.fn().mockResolvedValue({ id: 'subject-link' }),
        },
      });
      await expect(
        studentCall(prisma, [APP_ROLES.TEACHER as AppRole]),
      ).resolves.toBeUndefined();

      const where = (prisma as unknown as Mock).student_enrollments.findFirst
        .mock.calls[0][0].where;
      expect(where).not.toHaveProperty('term_id');
      expect(where.academic_year_id).toBe('ay-1');
    });

    it('scopes the term lookup to the caller tenant', async () => {
      const prisma = makePrisma({
        class_subjects: {
          findFirst: jest.fn().mockResolvedValue({ id: 'subject-link' }),
        },
      });
      await studentCall(prisma, [APP_ROLES.TEACHER as AppRole]);
      expect((prisma as unknown as Mock).terms.findFirst).toHaveBeenCalledWith({
        where: { id: 'term-1', tenant_id: TENANT },
        select: { academic_year_id: true },
      });
    });

    it('denies when the term is unknown or belongs to another tenant', async () => {
      const prisma = makePrisma({
        terms: { findFirst: jest.fn().mockResolvedValue(null) },
        class_subjects: {
          findFirst: jest.fn().mockResolvedValue({ id: 'subject-link' }),
        },
      });
      await expect(
        studentCall(prisma, [APP_ROLES.TEACHER as AppRole]),
      ).rejects.toThrow(ForbiddenException);
      expect(
        (prisma as unknown as Mock).student_enrollments.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('allows a teacher assigned to the requested term class', async () => {
      const prisma = makePrisma({
        class_subjects: {
          findFirst: jest.fn().mockResolvedValue({ id: 'subject-link' }),
        },
      });
      await expect(
        studentCall(prisma, [APP_ROLES.TEACHER as AppRole]),
      ).resolves.toBeUndefined();
    });

    it.each([APP_ROLES.ADMIN, APP_ROLES.SCHOOL_ADMIN, APP_ROLES.PRINCIPAL])(
      'allows %s without requiring an enrollment',
      async (role) => {
        const prisma = makePrisma();
        await expect(
          studentCall(prisma, [role as AppRole]),
        ).resolves.toBeUndefined();
        expect(
          (prisma as unknown as Mock).student_enrollments.findFirst,
        ).not.toHaveBeenCalled();
      },
    );

    it('preserves a linked parent path, including a parent who is also staff', async () => {
      const prisma = makePrisma({
        guardians: { findFirst: jest.fn().mockResolvedValue({ id: 'g-1' }) },
      });
      await expect(
        studentCall(prisma, [
          APP_ROLES.PARENT as AppRole,
          APP_ROLES.TEACHER as AppRole,
        ]),
      ).resolves.toBeUndefined();
      expect(
        (prisma as unknown as Mock).guardians.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          user_id: USER,
          tenant_id: TENANT,
          student_guardians: {
            some: { student_id: 'student-1', tenant_id: TENANT },
          },
        },
        select: { id: true },
      });
      expect(
        (prisma as unknown as Mock).student_enrollments.findFirst,
      ).not.toHaveBeenCalled();
    });

    // F-1 containment: a learner-only session gets no report card, its own
    // included (feature 01 FR-014: no learner sees grades in the first profile).
    it('refuses a student reading their own report', async () => {
      const prisma = makePrisma({
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            profile_id: USER,
            organization_id: 'org-a',
          }),
        },
      });
      await expect(
        studentCall(prisma, [APP_ROLES.STUDENT as AppRole]),
      ).rejects.toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('denies a school-A principal requesting a school-B student', async () => {
      const prisma = makePrisma({
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            profile_id: null,
            organization_id: 'org-b',
          }),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'principal', organization_id: 'org-a' },
            ]),
        },
      });

      await expect(
        studentCall(prisma, [APP_ROLES.PRINCIPAL as AppRole]),
      ).rejects.toThrow(/not scoped to that student school/i);
      expect(
        (prisma as unknown as Mock).student_enrollments.findFirst,
      ).not.toHaveBeenCalled();
    });
  });
});
