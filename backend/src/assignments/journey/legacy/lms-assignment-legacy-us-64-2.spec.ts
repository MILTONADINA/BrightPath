import { submitThroughJourney } from './lms-assignment-legacy-submit.helper';
import { ASSIGNMENT, ATTEMPT, INTENT, LEARNER, STUDENT, TENANT, asPrisma, journeyPrismaMock, withAssignment } from '../lms-assignment-journey.spec-helper';
import type { AttemptOutcome } from '../lms-assignment-attempt.helper';

/**
 * US-64.2 (legacy cutover): a learner submitting through either legacy route is never told
 * the work was submitted unless the one attempt service COMMITTED it; the legacy row is only
 * a read-compatibility projection of a committed attempt and never carries a file URL.
 */
function setup(legacyStatus: string | null = null) {
  const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
    assignment_submissions: Record<string, jest.Mock>;
  };
  withAssignment(prisma);
  prisma.assignment_submissions = {
    findFirst: jest.fn().mockResolvedValue(legacyStatus ? { id: 'l1', status: legacyStatus } : null),
    create: jest.fn().mockResolvedValue({ id: 'l1' }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  prisma.assignment_attempts.findFirst.mockResolvedValue({ student_id: STUDENT, text_body: 't', receipt_at: new Date() });
  return prisma;
}

const attemptsAnswering = (state: AttemptOutcome) => ({
  submit: jest.fn().mockResolvedValue({
    replayed: false,
    body: {
      attemptId: state === 'COMMITTED' ? ATTEMPT : null,
      attemptNo: state === 'COMMITTED' ? 1 : null,
      state,
      submitted: state === 'COMMITTED',
      lateness: null,
      receiptAt: null,
    },
  }),
});

const input = { tenantId: TENANT, userId: LEARNER, assignmentId: ASSIGNMENT, intentId: INTENT, text: 't' };

describe('US-64.2 legacy submit shows truthful states', () => {
  it.each<AttemptOutcome>(['REJECTED', 'PENDING', 'CONFLICTED', 'INDETERMINATE'])(
    '%s never reads as submitted and writes no legacy row',
    async (state) => {
      const prisma = setup();
      const out = await submitThroughJourney(asPrisma(prisma), attemptsAnswering(state), input);
      expect(out.body.submitted).toBe(false);
      expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
      expect(prisma.assignment_submissions.updateMany).not.toHaveBeenCalled();
    },
  );

  it('a committed attempt projects onto the legacy row with file_urls always empty', async () => {
    const prisma = setup();
    const out = await submitThroughJourney(asPrisma(prisma), attemptsAnswering('COMMITTED'), input);
    expect(out.body.submitted).toBe(true);
    expect(prisma.assignment_submissions.create.mock.calls[0][0].data.file_urls).toEqual([]);
  });

  it('an existing draft becomes the projection; only from draft, compare-and-set', async () => {
    const prisma = setup('draft');
    await submitThroughJourney(asPrisma(prisma), attemptsAnswering('COMMITTED'), input);
    expect(prisma.assignment_submissions.updateMany.mock.calls[0][0].where).toMatchObject({
      id: 'l1',
      tenant_id: TENANT,
      status: 'draft',
    });
  });
});
