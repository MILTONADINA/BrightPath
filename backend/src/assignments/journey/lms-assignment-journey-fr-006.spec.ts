import { Prisma } from '@prisma/client';
import { LmsAssignmentAttemptService } from './lms-assignment-attempt.service';
import { DisabledJourneyFileStatePort } from './lms-assignment-file-state.port';
import {
  ASSIGNMENT, ATTEMPT, INTENT, LEARNER, TENANT, VERSION,
  asPrisma, codeOf, journeyPrismaMock, withAssignment, withEnrolledLearner,
} from './lms-assignment-journey.spec-helper';

function setup() {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withEnrolledLearner(prisma);
  prisma.tenants.findFirst.mockResolvedValue({ timezone: 'Africa/Nairobi' });
  const row = { id: ATTEMPT, attempt_no: 1, state: 'COMMITTED', receipt_at: new Date('2026-11-02T08:00:00Z') };
  prisma.assignment_attempts.create.mockResolvedValue(row);
  return { prisma, row, service: new LmsAssignmentAttemptService(asPrisma(prisma), new DisabledJourneyFileStatePort()) };
}

describe('FR-006 numbered, version-bound, intent-keyed attempts with five outcomes', () => {
  it('commits attempt 1 bound to the published version', async () => {
    const { prisma, service } = setup();
    const out = await service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, text: 'my work' });
    expect(out.body).toMatchObject({ attemptNo: 1, state: 'COMMITTED', submitted: true });
    expect(prisma.assignment_attempts.create.mock.calls[0][0].data).toMatchObject({
      version_id: VERSION,
      attempt_no: 1,
      intent_id: INTENT,
      state: 'COMMITTED',
    });
  });

  it('a retry with the same intent returns the same attempt', async () => {
    const { prisma, row, service } = setup();
    await service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, text: 'my work' });
    const digest = prisma.assignment_attempts.create.mock.calls[0][0].data.effect_digest;
    prisma.assignment_attempts.findFirst.mockResolvedValue({ ...row, effect_digest: digest });
    const again = await service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, text: 'my work' });
    expect(again.replayed).toBe(true);
    expect(again.body.attemptId).toBe(ATTEMPT);
    expect(prisma.assignment_attempts.create).toHaveBeenCalledTimes(1);
  });

  it('the same intent with a different request is refused', async () => {
    const { prisma, row, service } = setup();
    prisma.assignment_attempts.findFirst.mockResolvedValue({ ...row, effect_digest: 'f'.repeat(64) });
    expect(await codeOf(service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, text: 'x' }))).toBe(
      'LMS.ASSIGNMENT.INTENT_REUSED_WITH_DIFFERENT_REQUEST',
    );
  });

  it('a second distinct attempt is CONFLICTED while redo is undecided', async () => {
    const { prisma, service } = setup();
    prisma.assignment_attempts.count.mockResolvedValue(1);
    expect(await codeOf(service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, text: 'x' }))).toBe(
      'LMS.ASSIGNMENT.ATTEMPT_CONFLICTED',
    );
  });

  it('an empty attempt is REJECTED', async () => {
    const { service } = setup();
    expect(await codeOf(service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT }))).toBe(
      'LMS.ASSIGNMENT.ATTEMPT_REJECTED',
    );
  });

  it('a lost commit answer is INDETERMINATE, never submitted', async () => {
    const { prisma, service } = setup();
    prisma.$transaction.mockRejectedValue(new Prisma.PrismaClientUnknownRequestError('lost', { clientVersion: 'x' }));
    const out = await service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, text: 'x' });
    expect(out.body).toMatchObject({ state: 'INDETERMINATE', submitted: false });
  });
});
