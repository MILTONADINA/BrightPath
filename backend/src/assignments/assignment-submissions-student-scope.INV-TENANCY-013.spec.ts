import { ForbiddenException } from '@nestjs/common';
import { AssignmentSubmissionsReadService } from './assignment-submissions-read.service';

/**
 * INV-TENANCY-013 — GET /assignments/submissions/student/:studentId.
 *
 * Found by an authenticated read-only test on local staging: a LEARNER got
 * 200 (empty array) for another learner of the same school, a sibling-school
 * learner, another tenant's learner and a random id, and a teacher got the
 * same for sibling-school / other-tenant ids, while guardian and administrator
 * got 403. A learner reads only their own submissions; staff read only a
 * learner of a school their route-authorizing role rows cover; every other id
 * gets the same 403 whether or not it exists.
 *
 * The double answers `students.findFirst` and `assignment_submissions.findMany`
 * from in-memory tables and honours only the predicates the query carries, so
 * a missing predicate RETURNS another learner's / school's / tenant's rows.
 */
const TENANT_A = 'tenant-a';
const TENANT_X = 'tenant-x';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';

interface StudentRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  profile_id: string;
}

const STUDENTS: StudentRow[] = [
  { id: 'learner-a', tenant_id: TENANT_A, organization_id: SCHOOL_A, profile_id: 'user-learner-a' }, // prettier-ignore
  { id: 'learner-a2', tenant_id: TENANT_A, organization_id: SCHOOL_A, profile_id: 'user-learner-a2' }, // prettier-ignore
  { id: 'learner-b', tenant_id: TENANT_A, organization_id: SCHOOL_B, profile_id: 'user-learner-b' }, // prettier-ignore
  { id: 'learner-x', tenant_id: TENANT_X, organization_id: 'school-x', profile_id: 'user-learner-x' }, // prettier-ignore
];

const submission = (studentId: string, tenantId: string, classId: string) => ({
  id: `sub-${studentId}`,
  tenant_id: tenantId,
  assignment_id: `assignment-${classId}`,
  student_id: studentId,
  status: 'submitted',
  score: null,
  graded_by: null,
  created_at: new Date('2026-01-01'),
  students: null,
  lms_assignments: {
    id: `assignment-${classId}`,
    title: 'Essay',
    description: null,
    due_date: null,
    max_score: null,
    class_id: classId,
    subject_id: 'subject-1',
    is_published: true,
    created_by: 'teacher-a',
  },
});

const SUBMISSIONS = [
  submission('learner-a', TENANT_A, 'class-a'),
  submission('learner-a2', TENANT_A, 'class-a'),
  submission('learner-b', TENANT_A, 'class-b'),
  submission('learner-x', TENANT_X, 'class-x'),
];

type Where = Record<string, unknown>;

function studentMatches(row: StudentRow, where: Where): boolean {
  for (const key of ['id', 'tenant_id', 'profile_id'] as const) {
    if (where[key] !== undefined && where[key] !== row[key]) return false;
  }
  const organization = where.organization_id as
    string | { in: string[] } | undefined;
  if (
    typeof organization === 'string' &&
    organization !== row.organization_id
  ) {
    return false;
  }
  if (
    organization &&
    typeof organization === 'object' &&
    !organization.in.includes(row.organization_id)
  ) {
    return false;
  }
  return true;
}

function buildPrisma(
  roleRows: { role: string; organization_id: string | null }[],
) {
  return {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT_A }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    user_roles: { findMany: jest.fn().mockResolvedValue(roleRows) },
    students: {
      findFirst: jest.fn(({ where }: { where: Where }) => {
        const row = STUDENTS.find((candidate) =>
          studentMatches(candidate, where),
        );
        return Promise.resolve(
          row ? { id: row.id, organization_id: row.organization_id } : null,
        );
      }),
    },
    classes: {
      findFirst: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve({
          organization_id: where.id === 'class-b' ? SCHOOL_B : SCHOOL_A,
        }),
      ),
    },
    class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
    submission_files: { findMany: jest.fn().mockResolvedValue([]) },
    assignment_submissions: {
      findMany: jest.fn(
        ({ where, cursor }: { where: Where; cursor?: unknown }) =>
          Promise.resolve(
            cursor
              ? []
              : SUBMISSIONS.filter(
                  (row) =>
                    row.tenant_id === where.tenant_id &&
                    row.student_id === where.student_id,
                ),
          ),
      ),
    },
  };
}

const LEARNER_ROWS = [{ role: 'student', organization_id: SCHOOL_A }];
const TEACHER_ROWS = [{ role: 'teacher', organization_id: SCHOOL_A }];

describe('INV-TENANCY-013 submissions by student id', () => {
  it.each(['learner-a2', 'learner-b', 'learner-x', 'learner-missing'])(
    'refuses a learner the submissions of %s with one 403 before any submission read',
    async (studentId) => {
      const prisma = buildPrisma(LEARNER_ROWS);
      const service = new AssignmentSubmissionsReadService(prisma as never);

      const refusal = service.getForStudent('user-learner-a', studentId, [
        'student',
      ]);

      await expect(refusal).rejects.toBeInstanceOf(ForbiddenException);
      await expect(refusal).rejects.toThrow(
        'You can only read your own submissions',
      );
      expect(prisma.assignment_submissions.findMany).not.toHaveBeenCalled();
    },
  );

  it('refuses a learner-only caller with no learner record the same way', async () => {
    const prisma = buildPrisma(LEARNER_ROWS);
    const service = new AssignmentSubmissionsReadService(prisma as never);

    await expect(
      service.getForStudent('user-without-record', 'learner-a', ['student']),
    ).rejects.toThrow('You can only read your own submissions');
    expect(prisma.assignment_submissions.findMany).not.toHaveBeenCalled();
  });

  it('serves a learner their own submissions with tenant and own id in the query (positive control)', async () => {
    const prisma = buildPrisma(LEARNER_ROWS);
    const service = new AssignmentSubmissionsReadService(prisma as never);

    const rows = await service.getForStudent('user-learner-a', 'learner-a', [
      'student',
    ]);

    expect(rows.map((row) => row.id)).toEqual(['sub-learner-a']);
    const where = prisma.assignment_submissions.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT_A,
      student_id: 'learner-a',
      students: { is: { tenant_id: TENANT_A, organization_id: SCHOOL_A } },
    });
  });

  it.each(['learner-b', 'learner-x', 'learner-missing'])(
    'refuses a school-A teacher the submissions of %s with one 403 before any submission read',
    async (studentId) => {
      const prisma = buildPrisma(TEACHER_ROWS);
      const service = new AssignmentSubmissionsReadService(prisma as never);

      const refusal = service.getForStudent('teacher-a', studentId, [
        'teacher',
      ]);

      await expect(refusal).rejects.toBeInstanceOf(ForbiddenException);
      await expect(refusal).rejects.toThrow(
        'Submissions of this learner are outside your scope',
      );
      expect(prisma.assignment_submissions.findMany).not.toHaveBeenCalled();
    },
  );

  it('serves a school-A teacher a school-A learner with tenant, school and id in the query (positive control)', async () => {
    const prisma = buildPrisma(TEACHER_ROWS);
    const service = new AssignmentSubmissionsReadService(prisma as never);

    const rows = await service.getForStudent('teacher-a', 'learner-a', [
      'teacher',
    ]);

    expect(rows.map((row) => row.id)).toEqual(['sub-learner-a']);
    const studentWhere = prisma.students.findFirst.mock.calls[1][0].where;
    expect(studentWhere).toEqual({
      id: 'learner-a',
      tenant_id: TENANT_A,
      deleted_at: null,
      organization_id: { in: [SCHOOL_A] },
    });
    const where = prisma.assignment_submissions.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT_A,
      student_id: 'learner-a',
      students: { is: { tenant_id: TENANT_A, organization_id: SCHOOL_A } },
    });
  });
});

describe('INV-TENANCY-013 submissions by student id — verifier controls', () => {
  const ADMIN_TENANT_WIDE = [{ role: 'admin', organization_id: null }];

  it('serves a tenant-wide administrator a sibling-school learner inside its tenant', async () => {
    const prisma = buildPrisma(ADMIN_TENANT_WIDE);
    const service = new AssignmentSubmissionsReadService(prisma as never);

    const rows = await service.getForStudent('admin-a', 'learner-b', ['admin']);

    expect(rows.map((row) => row.id)).toEqual(['sub-learner-b']);
    expect(prisma.students.findFirst.mock.calls[1][0].where).toEqual({
      id: 'learner-b',
      tenant_id: TENANT_A,
      deleted_at: null,
    });
    expect(
      prisma.assignment_submissions.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT_A,
      student_id: 'learner-b',
      students: { is: { tenant_id: TENANT_A, organization_id: SCHOOL_B } },
    });
  });

  it.each(['learner-x', 'learner-missing'])(
    'refuses a tenant-wide administrator %s with the same 403',
    async (studentId) => {
      const prisma = buildPrisma(ADMIN_TENANT_WIDE);
      const service = new AssignmentSubmissionsReadService(prisma as never);

      await expect(
        service.getForStudent('admin-a', studentId, ['admin']),
      ).rejects.toThrow('Submissions of this learner are outside your scope');
      expect(prisma.assignment_submissions.findMany).not.toHaveBeenCalled();
    },
  );
});
