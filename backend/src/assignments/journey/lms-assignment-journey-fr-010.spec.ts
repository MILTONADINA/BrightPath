import { LmsAssignmentResultService } from './lms-assignment-result.service';
import { recordResultDeliveryEvent } from './lms-assignment-result.helper';
import {
  ASSIGNMENT, ATTEMPT, LEARNER, ORG, RESULT, STUDENT, TENANT, VERSION,
  asPrisma, codeOf, journeyPrismaMock, withAssignment,
} from './lms-assignment-journey.spec-helper';

describe('FR-010 delivery state and learner read state are separate', () => {
  it('a provider event moves delivery state only', async () => {
    const prisma = journeyPrismaMock();
    const state = await recordResultDeliveryEvent(asPrisma(prisma), { tenantId: TENANT, organizationId: ORG, resultId: RESULT }, 'ACCEPTED');
    expect(state).toBe('PROVIDER_ACCEPTED');
    expect(Object.keys(prisma.assignment_results.updateMany.mock.calls[0][0].data).sort()).toEqual([
      'delivery_state',
      'delivery_updated_at',
    ]);
    expect(prisma.assignment_result_reads.createMany).not.toHaveBeenCalled();
  });

  it('a learner read records a read event and never moves delivery state', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    prisma.assignment_results.findFirst.mockResolvedValue({ id: RESULT, attempt_id: ATTEMPT, organization_id: ORG });
    prisma.assignment_attempts.findFirst.mockResolvedValue({
      id: ATTEMPT, assignment_id: ASSIGNMENT, version_id: VERSION, student_id: STUDENT, organization_id: ORG,
    });
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    await new LmsAssignmentResultService(asPrisma(prisma)).markRead(TENANT, LEARNER, RESULT);
    expect(prisma.assignment_result_reads.createMany.mock.calls[0][0]).toMatchObject({
      data: [{ tenant_id: TENANT, organization_id: ORG, result_id: RESULT, student_id: STUDENT }],
      skipDuplicates: true,
    });
    expect(prisma.assignment_results.updateMany).not.toHaveBeenCalled();
  });

  it("another learner's result answers 404", async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    prisma.assignment_results.findFirst.mockResolvedValue({ id: RESULT, attempt_id: ATTEMPT, organization_id: ORG });
    prisma.assignment_attempts.findFirst.mockResolvedValue({
      id: ATTEMPT, assignment_id: ASSIGNMENT, version_id: VERSION, student_id: 'someone-else', organization_id: ORG,
    });
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    expect(await codeOf(new LmsAssignmentResultService(asPrisma(prisma)).markRead(TENANT, LEARNER, RESULT))).toBe(
      'LMS.ASSIGNMENT.NOT_FOUND',
    );
  });
});
