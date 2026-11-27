import { Prisma } from '@prisma/client';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import {
  ASSIGNMENT,
  ATTEMPT,
  LEARNER,
  ORG,
  RESULT,
  STUDENT,
  TENANT,
  asPrisma,
  journeyPrismaMock,
  withAssignment,
  withEnrolledLearner,
} from './lms-assignment-journey.spec-helper';

describe('US-64.3 review and publish results with minimum disclosure', () => {
  it('the learner projection shows released versions with delivery and read as separate fields', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    // DC-1: the learner's attempts are feature 65 lms_assignment_attempts rows.
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([
      { id: ATTEMPT },
    ]);
    const at = new Date('2026-11-06T10:00:00Z');
    prisma.assignment_results.findMany.mockResolvedValue([
      {
        id: 'r2',
        result_version: 2,
        score: new Prisma.Decimal('18.5'),
        feedback: 'Better',
        state: 'PUBLISHED',
        supersedes_id: RESULT,
        delivery_state: 'PROVIDER_ACCEPTED',
        created_at: at,
      },
      {
        id: RESULT,
        result_version: 1,
        score: new Prisma.Decimal('15'),
        feedback: null,
        state: 'RETURNED',
        supersedes_id: null,
        delivery_state: 'DELIVERED',
        created_at: at,
      },
    ]);
    prisma.assignment_result_reads.findMany.mockResolvedValue([
      { result_id: RESULT, read_at: at },
    ]);
    const view = await new LmsAssignmentResultService(
      asPrisma(prisma),
    ).learnerResults(TENANT, LEARNER, ASSIGNMENT);
    expect(view.data[0]).toMatchObject({
      resultVersion: 2,
      score: '18.5',
      deliveryState: 'PROVIDER_ACCEPTED',
      readAt: null,
    });
    expect(view.data[1]).toMatchObject({
      resultVersion: 1,
      deliveryState: 'DELIVERED',
      readAt: at.toISOString(),
    });
    expect(
      prisma.assignment_results.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      state: { in: ['RETURNED', 'PUBLISHED'] },
    });
    expect(
      prisma.lms_assignment_attempts.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      assignment_id: ASSIGNMENT,
      student_id: STUDENT,
    });
  });
});
