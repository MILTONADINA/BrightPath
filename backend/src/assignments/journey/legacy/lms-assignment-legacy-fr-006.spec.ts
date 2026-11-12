import { LmsSubmissionsService } from '../../../lms/lms-submissions.service';
import { submitStudentAssignment } from '../../assignment-submit.helper';
import { ASSIGNMENT, ATTEMPT, INTENT, LEARNER, STUDENT, TENANT, asPrisma, journeyPrismaMock, withAssignment } from '../lms-assignment-journey.spec-helper';
import type { AttemptOutcome } from '../lms-assignment-attempt.helper';

/**
 * FR-006 (legacy cutover): both legacy submit routes delegate to the one attempt service, so
 * each produces the same numbered, version-bound attempt request carrying intent_id and the
 * Idempotency-Key, and reports exactly one of the five outcomes unchanged.
 */
function setup() {
  const prisma = journeyPrismaMock() as ReturnType<typeof journeyPrismaMock> & {
    assignment_submissions: Record<string, jest.Mock>;
  };
  withAssignment(prisma);
  prisma.assignment_submissions = {
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ id: 'legacy-1' }),
    updateMany: jest.fn(),
  };
  prisma.assignment_attempts.findFirst.mockResolvedValue({
    student_id: STUDENT,
    text_body: 'essay',
    receipt_at: new Date('2026-11-02T08:00:00Z'),
  });
  return prisma;
}

const outcome = (state: AttemptOutcome, replayed = false) => ({
  replayed,
  body: {
    attemptId: state === 'COMMITTED' ? ATTEMPT : null,
    attemptNo: state === 'COMMITTED' ? 1 : null,
    state,
    submitted: state === 'COMMITTED',
    lateness: state === 'COMMITTED' ? 'ON_TIME' : null,
    receiptAt: null,
  },
});

describe('FR-006 one attempt service behind both legacy submit routes', () => {
  it('both routes send the identical intent-keyed attempt request (parity)', async () => {
    const attempts = { submit: jest.fn().mockResolvedValue(outcome('COMMITTED')) };
    const prisma = setup();
    await submitStudentAssignment(asPrisma(prisma), attempts, {
      assignmentId: ASSIGNMENT,
      tenantId: TENANT,
      dto: { intent_id: INTENT, text_content: 'essay' },
      userId: LEARNER,
      idempotencyHeader: 'idem-key-1234',
    });
    await new LmsSubmissionsService(asPrisma(prisma), attempts as never).submit(
      TENANT,
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, submission_text: 'essay' },
      'idem-key-1234',
    );
    expect(attempts.submit).toHaveBeenCalledTimes(2);
    expect(attempts.submit.mock.calls[0]).toEqual(attempts.submit.mock.calls[1]);
    expect(attempts.submit.mock.calls[0]).toEqual([
      TENANT,
      LEARNER,
      ASSIGNMENT,
      { intent_id: INTENT, text: 'essay' },
      'idem-key-1234',
    ]);
  });

  it.each<AttemptOutcome>(['COMMITTED', 'REJECTED', 'PENDING', 'CONFLICTED', 'INDETERMINATE'])(
    'reports the %s outcome unchanged, submitted only when COMMITTED',
    async (state) => {
      const attempts = { submit: jest.fn().mockResolvedValue(outcome(state)) };
      const out = await new LmsSubmissionsService(asPrisma(setup()), attempts as never).submit(
        TENANT,
        LEARNER,
        ASSIGNMENT,
        { intent_id: INTENT },
      );
      expect(out.body.state).toBe(state);
      expect(out.body.submitted).toBe(state === 'COMMITTED');
    },
  );

  it('a replay of the same intent is reported as a replay of the same attempt', async () => {
    const attempts = { submit: jest.fn().mockResolvedValue(outcome('COMMITTED', true)) };
    const out = await submitStudentAssignment(asPrisma(setup()), attempts, {
      assignmentId: ASSIGNMENT,
      tenantId: TENANT,
      dto: { intent_id: INTENT },
      userId: LEARNER,
    });
    expect(out).toMatchObject({ replayed: true, body: { attemptId: ATTEMPT, attemptNo: 1 } });
  });

  it('an attempt service refusal (e.g. CONFLICTED) propagates and writes no legacy row', async () => {
    const prisma = setup();
    const attempts = { submit: jest.fn().mockRejectedValue(new Error('CONFLICTED')) };
    await expect(
      new LmsSubmissionsService(asPrisma(prisma), attempts as never).submit(TENANT, LEARNER, ASSIGNMENT, {
        intent_id: INTENT,
      }),
    ).rejects.toThrow('CONFLICTED');
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
  });
});
