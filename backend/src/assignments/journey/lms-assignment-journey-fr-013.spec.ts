import { LmsAssignmentAttemptService } from './lms-assignment-attempt.service';
import { DisabledJourneyFileStatePort } from './lms-assignment-file-state.port';
import { LmsAssignmentJourneySubmitAttemptDto } from '../dto/lms-assignment-journey.dto';
import {
  ASSIGNMENT, ATTEMPT, INTENT, LEARNER, ORG, TENANT,
  asPrisma, journeyPrismaMock, withAssignment, withEnrolledLearner,
} from './lms-assignment-journey.spec-helper';

const SCOPED_MODELS = [
  'assignment_publications',
  'assignment_audience_members',
  'assignment_versions',
  'assignment_extensions',
  'assignment_attempts',
] as const;

describe('FR-013 explicit tenant, school leaf and resource predicates', () => {
  it('every journey read and write on the submit path carries tenant and leaf', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    prisma.tenants.findFirst.mockResolvedValue({ timezone: 'UTC' });
    prisma.assignment_attempts.create.mockResolvedValue({ id: ATTEMPT, attempt_no: 1, state: 'COMMITTED', receipt_at: new Date() });
    await new LmsAssignmentAttemptService(asPrisma(prisma), new DisabledJourneyFileStatePort()).submit(
      TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, text: 'w' },
    );
    expect(prisma.lms_assignments.findFirst.mock.calls[0][0].where).toMatchObject({ id: ASSIGNMENT, tenant_id: TENANT });
    for (const model of SCOPED_MODELS) {
      for (const [args] of prisma[model].findFirst.mock.calls) {
        expect(args.where.tenant_id).toBe(TENANT);
        if (model !== 'assignment_attempts') expect(args.where.organization_id).toBe(ORG);
      }
    }
    for (const [args] of prisma.assignment_attempts.count.mock.calls) {
      expect(args.where).toMatchObject({ tenant_id: TENANT, organization_id: ORG, assignment_id: ASSIGNMENT });
    }
    expect(prisma.assignment_attempts.create.mock.calls[0][0].data).toMatchObject({ tenant_id: TENANT, organization_id: ORG });
    expect(prisma.assignment_lateness_facts.create.mock.calls[0][0].data).toMatchObject({ tenant_id: TENANT, organization_id: ORG });
  });

  it('the learner identity cannot come from the body', () => {
    const dto = new LmsAssignmentJourneySubmitAttemptDto();
    for (const key of ['student_id', 'studentId', 'tenant_id', 'organization_id']) {
      expect(key in dto).toBe(false);
    }
  });
});
