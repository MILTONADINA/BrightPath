import { Prisma } from '@prisma/client';
// DC-1 (stage3 merge a39639c17): the journey extension service was split; the typed lateness
// review lives in LmsAssignmentLatenessReviewService (extensions are feature 65 policy versions).
import { LmsAssignmentLatenessReviewService } from './lms-assignment-lateness-review.service';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import {
  classifyLateness,
  resolveEffectiveAssessmentPolicy,
} from './lms-assignment-lateness.policy';
import {
  ATTEMPT,
  INTENT,
  ORG,
  TEACHER,
  TENANT,
  VERSION,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withScopedAttempt,
  withStaffAssignment,
} from './lms-assignment-journey.spec-helper';

jest.mock(
  '../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)),
    };
  },
);

const openFact = {
  id: 'f1',
  fact_version: 1,
  receipt_at: new Date(),
  school_local_receipt: 'x',
  version_id: VERSION,
  extension_version: null,
  classification: 'LATE',
  review_state: 'OPEN',
  review_outcome: null,
  reason_code: null,
  decided_by: null,
};

function setup() {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withStaffAssignment(prisma);
  withScopedAttempt(prisma); // DC-1: feature 65 attempt row in ORG
  prisma.assignment_lateness_facts.findFirst.mockResolvedValue(openFact);
  return prisma;
}

describe('FR-012 no penalty without policy; typed review keeps original facts', () => {
  it('no effective-dated policy exists, and late work is never rejected', () => {
    expect(
      resolveEffectiveAssessmentPolicy(
        { tenantId: TENANT, organizationId: ORG },
        new Date(),
      ),
    ).toBeNull();
    expect(
      classifyLateness({
        receiptAt: new Date(2),
        dueAt: new Date(1),
        extensionDueAt: null,
        transferStartedAt: null,
      }),
    ).toEqual({ classification: 'LATE', reviewState: 'OPEN' });
  });

  it('APPLY_POLICY is refused without an approved policy', async () => {
    const prisma = setup();
    const service = new LmsAssignmentLatenessReviewService(asPrisma(prisma));
    expect(
      await codeOf(
        service.review(TENANT, TEACHER, ATTEMPT, {
          intent_id: INTENT,
          outcome: 'APPLY_POLICY',
          reasonCode: 'LATE_WORK',
          factVersion: 1,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.POLICY_REQUIRED');
    expect(prisma.assignment_lateness_facts.create).not.toHaveBeenCalled();
  });

  it('a typed review appends version 2 and keeps the original fact', async () => {
    const prisma = setup();
    prisma.assignment_lateness_facts.create.mockResolvedValue({
      ...openFact,
      fact_version: 2,
      review_state: 'REVIEWED',
      review_outcome: 'ACCEPT',
    });
    const out = await new LmsAssignmentLatenessReviewService(
      asPrisma(prisma),
    ).review(TENANT, TEACHER, ATTEMPT, {
      intent_id: INTENT,
      outcome: 'ACCEPT',
      reasonCode: 'NETWORK_DELAY',
      factVersion: 1,
    });
    expect(out.body).toMatchObject({ factVersion: 2, reviewOutcome: 'ACCEPT' });
    expect(
      prisma.assignment_lateness_facts.create.mock.calls[0][0].data,
    ).toMatchObject({
      fact_version: 2,
      classification: 'LATE',
      review_state: 'REVIEWED',
      decided_by: TEACHER,
    });
    expect(prisma.assignment_lateness_facts.updateMany).not.toHaveBeenCalled();
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();
  });

  it('a fact that is not open cannot be reviewed again', async () => {
    const prisma = setup();
    prisma.assignment_lateness_facts.findFirst.mockResolvedValue({
      ...openFact,
      review_state: 'NONE',
    });
    expect(
      await codeOf(
        new LmsAssignmentLatenessReviewService(asPrisma(prisma)).review(
          TENANT,
          TEACHER,
          ATTEMPT,
          {
            intent_id: INTENT,
            outcome: 'ACCEPT',
            reasonCode: 'OK_CODE',
            factVersion: 1,
          },
        ),
      ),
    ).toBe('LMS.ASSIGNMENT.REVIEW_NOT_OPEN');
  });

  it('returning or publishing a result needs the review rule', async () => {
    const prisma = setup();
    withScopedAttempt(prisma, { maxScore: new Prisma.Decimal(20) });
    const service = new LmsAssignmentResultService(asPrisma(prisma));
    for (const action of ['RETURN', 'PUBLISH'] as const) {
      expect(
        await codeOf(
          service.record(TENANT, TEACHER, ATTEMPT, {
            intent_id: INTENT,
            score: '5',
            action,
            baseResultVersion: 0,
          }),
        ),
      ).toBe('LMS.ASSIGNMENT.POLICY_REQUIRED');
    }
  });
});
