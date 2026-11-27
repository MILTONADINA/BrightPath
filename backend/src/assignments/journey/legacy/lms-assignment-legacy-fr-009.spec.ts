import { Prisma } from '@prisma/client';
import { LmsAssignmentResultService } from '../lms-assignment-result.service';
import {
  recordLegacyGrade,
  recordLegacyReturn,
} from './lms-assignment-legacy-result.helper';
import {
  ASSIGNMENT,
  INTENT,
  RESULT,
  STUDENT,
  TEACHER,
  TENANT,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withScopedAttempt,
  withStaffAssignment,
} from '../lms-assignment-journey.spec-helper';

jest.mock(
  '../../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)),
    };
  },
);

/**
 * FR-009 (legacy cutover): the legacy grade and return routes create a new superseding result
 * version through the one result service (exact decimal bounded by the version maximum) and
 * never overwrite the earlier version; the legacy columns are a dual-written mirror.
 */
function setup() {
  const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
    assignment_submissions: Record<string, jest.Mock>;
  };
  withAssignment(prisma);
  withStaffAssignment(prisma);
  prisma.assignment_submissions = {
    findFirst: jest
      .fn()
      .mockResolvedValue({
        id: 'sub-1',
        assignment_id: ASSIGNMENT,
        student_id: STUDENT,
      }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  // DC-1: the committed attempt is feature 65's row, bound to a policy version (max 20).
  withScopedAttempt(prisma, { maxScore: new Prisma.Decimal(20) });
  return { prisma, results: new LmsAssignmentResultService(asPrisma(prisma)) };
}

describe('FR-009 legacy grade/return create superseding result versions', () => {
  it('a correction is version 2 superseding version 1, and version 1 is never updated', async () => {
    const { prisma, results } = setup();
    prisma.assignment_results.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: RESULT, result_version: 1 })
      .mockResolvedValueOnce({
        result_version: 2,
        score: new Prisma.Decimal('17.25'),
        feedback: null,
        created_at: new Date(),
      });
    prisma.assignment_results.create.mockResolvedValue({
      id: 'r2',
      result_version: 2,
      state: 'DRAFT',
    });
    await recordLegacyGrade(asPrisma(prisma), results, {
      tenantId: TENANT,
      actorId: TEACHER,
      submissionId: 'sub-1',
      dto: { intent_id: INTENT, score: 17.25, base_result_version: 1 },
    });
    expect(
      prisma.assignment_results.create.mock.calls[0][0].data,
    ).toMatchObject({
      result_version: 2,
      supersedes_id: RESULT,
      score: new Prisma.Decimal('17.25'),
    });
    expect(prisma.assignment_results.updateMany).not.toHaveBeenCalled();
    expect(
      prisma.assignment_submissions.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      score: new Prisma.Decimal('17.25'),
      status: 'graded',
    });
  });

  it('a mark above the version maximum is refused with SCORE_OUT_OF_RANGE and nothing is written', async () => {
    const { prisma, results } = setup();
    const code = await codeOf(
      recordLegacyGrade(asPrisma(prisma), results, {
        tenantId: TENANT,
        actorId: TEACHER,
        submissionId: 'sub-1',
        dto: { intent_id: INTENT, score: 21, base_result_version: 0 },
      }),
    );
    expect(code).toBe('LMS.ASSIGNMENT.SCORE_OUT_OF_RANGE');
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
  });

  it('a stale base version is refused instead of overwriting a newer result', async () => {
    const { prisma, results } = setup();
    prisma.assignment_results.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: RESULT, result_version: 3 });
    expect(
      await codeOf(
        recordLegacyGrade(asPrisma(prisma), results, {
          tenantId: TENANT,
          actorId: TEACHER,
          submissionId: 'sub-1',
          dto: { intent_id: INTENT, score: 10, base_result_version: 1 },
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.STALE_BASE_RESULT');
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();
  });

  it('RETURN needs the school review rule; without it nothing is written (no default)', async () => {
    const { prisma, results } = setup();
    prisma.assignment_results.findFirst
      .mockResolvedValueOnce({
        score: new Prisma.Decimal('12'),
        feedback: 'ok',
      }) // base v1
      .mockResolvedValueOnce(null); // no replay
    expect(
      await codeOf(
        recordLegacyReturn(asPrisma(prisma), results, {
          tenantId: TENANT,
          actorId: TEACHER,
          submissionId: 'sub-1',
          dto: { intent_id: INTENT, base_result_version: 1 },
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.POLICY_REQUIRED');
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
  });

  it('a submission with no committed attempt answers 404 without confirming it exists', async () => {
    const { prisma, results } = setup();
    prisma.lms_assignment_attempts.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(
        recordLegacyGrade(asPrisma(prisma), results, {
          tenantId: TENANT,
          actorId: TEACHER,
          submissionId: 'sub-1',
          dto: { intent_id: INTENT, score: 1, base_result_version: 0 },
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
  });
});
