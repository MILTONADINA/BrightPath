import { LmsAssignmentAttemptService } from './lms-assignment-attempt.service';
import {
  ASSIGNMENT, ATTEMPT, INTENT, LEARNER, TENANT,
  asPrisma, journeyPrismaMock, withAssignment, withEnrolledLearner,
} from './lms-assignment-journey.spec-helper';

function setup(due: Date) {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withEnrolledLearner(prisma, due);
  prisma.tenants.findFirst.mockResolvedValue({ timezone: 'Africa/Nairobi' });
  prisma.assignment_attempts.create.mockResolvedValue({ id: ATTEMPT, attempt_no: 1, state: 'COMMITTED', receipt_at: new Date() });
  return prisma;
}

describe('US-64.4 lateness is recorded as facts, not penalties', () => {
  it('work received after an interruption inside an extension records the extension and no penalty', async () => {
    const prisma = setup(new Date(Date.now() - 60 * 60 * 1000));
    prisma.assignment_extensions.findFirst.mockResolvedValue({ version_no: 3, due_at: new Date(Date.now() + 60 * 60 * 1000) });
    const out = await new LmsAssignmentAttemptService(asPrisma(prisma), { statesFor: jest.fn() }).submit(
      TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, text: 'late but extended' },
    );
    expect(out.body).toMatchObject({ state: 'COMMITTED', lateness: 'WITHIN_EXTENSION' });
    expect(prisma.assignment_lateness_facts.create.mock.calls[0][0].data).toMatchObject({ extension_version: 3, review_state: 'NONE' });
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();
  });

  it('indeterminate network delay routes to review and is still accepted', async () => {
    const prisma = setup(new Date(Date.now() - 5 * 60 * 1000));
    const started = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const out = await new LmsAssignmentAttemptService(asPrisma(prisma), { statesFor: jest.fn() }).submit(
      TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, text: 'w', transferStartedAt: started },
    );
    expect(out.body).toMatchObject({ state: 'COMMITTED', lateness: 'REVIEW_REQUIRED' });
    expect(prisma.assignment_lateness_facts.create.mock.calls[0][0].data).toMatchObject({ review_state: 'OPEN' });
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();
  });
});
