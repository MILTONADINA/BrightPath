import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./lms-attempt-context.helper', () => ({
  loadLearner: jest.fn(async () => ({ tenantId: 't1', student: { id: 's1' } })),
  loadLearnerContext: jest.fn(async () => ({
    assignment: { organization_id: 'o1' },
  })),
}));
jest.mock('./lms-attempt-replay.helper', () => ({
  replayAttemptIntent: jest.fn(),
}));
jest.mock('./lms-assignment-model-access.helper', () => ({
  raceToNull: jest.fn(async () => null),
}));
jest.mock('./lms-attempt-write.helper', () => ({
  appendVersion: jest.fn(),
  moveAttempt: jest.fn(),
}));
jest.mock('./lms-attempt-view.helper', () => ({ loadSubmitView: jest.fn() }));

import { replayAttemptIntent } from './lms-attempt-replay.helper';
import { LmsAttemptWithdrawService } from './lms-attempt-withdraw.service';

const attempt = { id: 'a1', state: 'submitted', current_version_no: 2 };
const prisma = {
  lms_assignment_attempts: { findFirst: jest.fn(async () => attempt) },
  $transaction: jest.fn(),
};
const svc = new LmsAttemptWithdrawService(prisma as never);
const dto = { intent_id: 'i1', reason: ' mistaken ' } as never;

describe('LmsAttemptWithdrawService lost transaction race', () => {
  beforeEach(() => (replayAttemptIntent as jest.Mock).mockReset());

  it('answers the concurrent winner when the same intent committed first', async () => {
    const view = { id: 'v-winner' };
    (replayAttemptIntent as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(view);
    await expect(svc.withdraw('u1', 'asg1', 'a1', dto, 'key')).resolves.toBe(
      view,
    );
    expect(prisma.lms_assignment_attempts.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'a1',
        tenant_id: 't1',
        assignment_id: 'asg1',
        student_id: 's1',
      },
    });
    expect((replayAttemptIntent as jest.Mock).mock.calls[1][1]).toMatchObject({
      tenantId: 't1',
      studentId: 's1',
      assignmentId: 'asg1',
      intentId: 'i1',
    });
  });

  it('refuses with a state-invalid error when the attempt changed and no winner exists', async () => {
    (replayAttemptIntent as jest.Mock).mockResolvedValue(null);
    await expect(
      svc.withdraw('u1', 'asg1', 'a1', dto, 'key'),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.SUBMISSION_ATTEMPT_STATE_INVALID,
      }),
    });
  });
});
