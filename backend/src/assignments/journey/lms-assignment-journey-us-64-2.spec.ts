import { LmsAssignmentAttemptService } from './lms-assignment-attempt.service';
import {
  ASSIGNMENT, ATTEMPT, INTENT, LEARNER, TENANT,
  asPrisma, journeyPrismaMock, withAssignment, withEnrolledLearner,
} from './lms-assignment-journey.spec-helper';

const FILE = '00000000-0000-4000-8000-0000000000f1';

describe('US-64.2 submit work and see truthful states', () => {
  it('a file in scanning shows as a file state on a committed attempt, never as the attempt state', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    prisma.assignment_attempts.findMany.mockResolvedValue([
      { id: ATTEMPT, attempt_no: 1, state: 'COMMITTED', receipt_at: new Date() },
    ]);
    prisma.assignment_attempt_files.findMany.mockResolvedValue([{ attempt_id: ATTEMPT, file_id: FILE }]);
    const port = { statesFor: jest.fn().mockResolvedValue(new Map([[FILE, 'SCANNING']])) };
    const page = await new LmsAssignmentAttemptService(asPrisma(prisma), port).listMine(TENANT, LEARNER, ASSIGNMENT, {});
    expect(page.data[0]).toMatchObject({ state: 'COMMITTED', submitted: true, files: [{ fileId: FILE, state: 'SCANNING' }] });
  });

  it('with no committed attempt nothing reads as submitted', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    const port = { statesFor: jest.fn() };
    const page = await new LmsAssignmentAttemptService(asPrisma(prisma), port).listMine(TENANT, LEARNER, ASSIGNMENT, {});
    expect(page.data).toEqual([]);
    expect(port.statesFor).not.toHaveBeenCalled();
  });

  it('submitting twice with the same intent yields one attempt', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    prisma.tenants.findFirst.mockResolvedValue({ timezone: 'UTC' });
    const row = { id: ATTEMPT, attempt_no: 1, state: 'COMMITTED', receipt_at: new Date() };
    prisma.assignment_attempts.create.mockResolvedValue(row);
    const service = new LmsAssignmentAttemptService(asPrisma(prisma), { statesFor: jest.fn() });
    const first = await service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, linkUrl: 'https://example.org/w' });
    const digest = prisma.assignment_attempts.create.mock.calls[0][0].data.effect_digest;
    prisma.assignment_attempts.findFirst.mockResolvedValue({ ...row, effect_digest: digest });
    const second = await service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, linkUrl: 'https://example.org/w' });
    expect(second.body.attemptId).toBe(first.body.attemptId);
    expect(prisma.assignment_attempts.create).toHaveBeenCalledTimes(1);
  });
});
