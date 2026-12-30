/**
 * Feature 71: the quiz model's capability port is asked with the school of the
 * quiz being acted on, so a grant at one school never acts at another.
 */
import { Logger } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { asTx } from '../common/testing/prisma-double.spec-helper';
import { authorizeAuthorForQuiz } from './lms-quiz-authority.helper';
import * as model from './lms-quiz-model.helper';

const TENANT = 'tenant-a';
const TEACHER = 'teacher-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';

const quizzes = [
  { id: 'quiz-a', organization_id: SCHOOL_A },
  { id: 'quiz-b', organization_id: SCHOOL_B },
];

const prisma = {
  profiles: { findUnique: () => Promise.resolve({ tenant_id: TENANT }) },
  lms_quizzes: {
    findFirst: ({
      where,
    }: {
      where: { id: string; tenant_id: string; organization_id?: string };
    }) =>
      Promise.resolve(
        quizzes.find(
          (quiz) =>
            where.tenant_id === TENANT &&
            quiz.id === where.id &&
            (where.organization_id ?? quiz.organization_id) ===
              quiz.organization_id,
        ) ?? null,
      ),
  },
};

/** A source holding the capability at school A only. */
const grants = {
  holds: (scope: { organizationId: string }) =>
    Promise.resolve(scope.organizationId === SCHOOL_A),
};

const versions = {
  creatorAssignmentVersion: () => Promise.resolve(1),
  learnerRelationshipVersion: () => Promise.resolve(1),
};

describe('LMS quiz authoring capability and school', () => {
  // The teaching assignment is not what this proves.
  beforeAll(() => {
    jest.spyOn(model, 'hasCurrentTeachingAssignment').mockResolvedValue(true);
  });
  afterAll(() => jest.restoreAllMocks());
  const deps = { prisma: asTx(prisma), grants, versions };

  it('OWNER-GRANT-001 FR-072: a grant at school A authors a quiz of school A and not one of school B', async () => {
    await expect(
      authorizeAuthorForQuiz(deps, TEACHER, 'quiz-a'),
    ).resolves.toMatchObject({ scope: { organizationId: SCHOOL_A } });
    await expect(
      authorizeAuthorForQuiz(deps, TEACHER, 'quiz-b'),
    ).rejects.toMatchObject({ code: ErrorCode.QUIZ_NOT_FOUND });
  });

  it('OWNER-GRANT-001 FR-072: the port is asked with the school of the quiz', async () => {
    const asked = jest.spyOn(grants, 'holds');
    await authorizeAuthorForQuiz(deps, TEACHER, 'quiz-a');
    expect(asked).toHaveBeenCalledWith(
      { tenantId: TENANT, organizationId: SCHOOL_A },
      TEACHER,
      'lms.quiz.author',
    );
  });

  it('OWNER-GRANT-001 FR-009: an absent quiz and another school quiz log one same denial with no identifier', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const logged = async (quizId: string) => {
      warn.mockClear();
      await expect(
        authorizeAuthorForQuiz(deps, TEACHER, quizId),
      ).rejects.toMatchObject({ code: ErrorCode.QUIZ_NOT_FOUND });
      return warn.mock.calls;
    };
    const line = [
      [{ signal: 'quiz_authority_denied', capability: 'lms.quiz.author' }],
    ];
    expect(await logged('quiz-b')).toEqual(line);
    expect(await logged('quiz-absent')).toEqual(line);
  });
});
