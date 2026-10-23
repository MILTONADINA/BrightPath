import { learnerOnlyReadWhere } from './assignment-organization-scope.helper';
import { findAssignmentById } from './assignment-read.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

const TENANT = 'tenant-1';
const USER = 'student-user';
const ASSIGNMENT = '11111111-1111-4111-8111-111111111111';

const enrolmentPredicate = {
  is_published: true,
  AND: [
    {
      classes: {
        is: {
          class_sections: {
            some: {
              tenant_id: TENANT,
              student_enrollments: {
                some: {
                  tenant_id: TENANT,
                  status: { in: ENROLLED_STATUSES },
                  deleted_at: null,
                  students: {
                    is: {
                      profile_id: USER,
                      tenant_id: TENANT,
                      deleted_at: null,
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  ],
};

function fakePrisma(role: string, row: unknown) {
  return {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role, organization_id: 'school-a' }]),
    },
    lms_assignments: {
      findFirst: jest
        .fn()
        // 1st call: resolveScopedAssignmentTarget; 2nd: the scoped read.
        .mockResolvedValueOnce({
          id: ASSIGNMENT,
          class_id: 'class-a',
          subject_id: 'subject-a',
          created_by: 'teacher-1',
          max_score: null,
          classes: { organization_id: 'school-a' },
        })
        .mockResolvedValueOnce(row),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
    assignment_files: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

describe('learner enrolment predicate on GET /assignments/:id', () => {
  it('binds a learner-only read to published + enrolled-class', () => {
    expect(learnerOnlyReadWhere(TENANT, USER, ['student'])).toEqual(
      enrolmentPredicate,
    );
  });

  it.each(['admin', 'principal', 'teacher', 'hod'])(
    'leaves a %s read identity-scoped only',
    (role) => {
      expect(learnerOnlyReadWhere(TENANT, USER, [role])).toEqual({});
    },
  );

  it('sends the enrolment predicate with the student read', async () => {
    const prisma = fakePrisma('student', null);
    await findAssignmentById(prisma as never, ASSIGNMENT, TENANT, USER, [
      'student',
    ]);
    const scopedRead = prisma.lms_assignments.findFirst.mock.calls[1][0];
    expect(scopedRead.where).toEqual({
      id: ASSIGNMENT,
      tenant_id: TENANT,
      class_id: 'class-a',
      ...enrolmentPredicate,
    });
  });

  it('answers null (404) for a student not enrolled in the class', async () => {
    const prisma = fakePrisma('student', null);
    await expect(
      findAssignmentById(prisma as never, ASSIGNMENT, TENANT, USER, [
        'student',
      ]),
    ).resolves.toBeNull();
    expect(prisma.assignment_files.findMany).not.toHaveBeenCalled();
  });
});
