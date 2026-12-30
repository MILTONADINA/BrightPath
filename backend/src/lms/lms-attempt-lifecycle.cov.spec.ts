import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./lms-attempt-context.helper', () => ({
  loadLearnerContext: jest.fn(),
}));
jest.mock('./lms-attempt-replay.helper', () => ({
  replayAttemptIntent: jest.fn(),
}));
jest.mock('./lms-assignment-model-access.helper', () => ({
  emitLmsSignal: jest.fn(),
  raceToNull: jest.fn(),
}));
jest.mock('./lms-submission-payload.helper', () => ({
  validateLmsDraftPayload: jest.fn(() => ({ text: 'x' })),
}));
jest.mock('./lms-assignment-file-reservation.helper', () => ({
  assertLmsFilePayloadAttachable: jest.fn(),
}));
jest.mock('./lms-attempt-write.helper', () => ({
  appendVersion: jest.fn(),
  moveAttempt: jest.fn(),
  openAttempt: jest.fn(),
}));
jest.mock('./lms-attempt-view.helper', () => ({
  loadSubmitView: jest.fn(async () => ({ view: true })),
}));
jest.mock('./lms-policy-write.helper', () => ({
  lmsRequestDigest: jest.fn(() => 'digest'),
}));
jest.mock('./lms-assignment-file-profile', () => ({
  ...jest.requireActual('./lms-assignment-file-profile'),
  assertFilePurposesEnabled: jest.fn(),
}));

import { loadLearnerContext } from './lms-attempt-context.helper';
import { replayAttemptIntent } from './lms-attempt-replay.helper';
import {
  emitLmsSignal,
  raceToNull,
} from './lms-assignment-model-access.helper';
import { validateLmsDraftPayload } from './lms-submission-payload.helper';
import { assertFilePurposesEnabled } from './lms-assignment-file-profile';
import { loadSubmitView } from './lms-attempt-view.helper';
import { LmsAttemptLifecycleService } from './lms-attempt-lifecycle.service';

const ctx = (policy: Record<string, unknown> = {}) => ({
  tenantId: 't1',
  student: { id: 's1' },
  policy: { submission_format: 'text', attempts_allowed: 1, ...policy },
});
const prisma = {
  lms_assignment_attempts: { findMany: jest.fn(async () => []) },
  $transaction: jest.fn(),
};
const svc = new LmsAttemptLifecycleService(prisma as never);
const dto = { intent_id: 'i1', text: 'x' } as never;

beforeEach(() => {
  jest.clearAllMocks();
  (loadLearnerContext as jest.Mock).mockResolvedValue(ctx());
  (replayAttemptIntent as jest.Mock).mockResolvedValue(null);
  (raceToNull as jest.Mock).mockResolvedValue('v1');
  prisma.lms_assignment_attempts.findMany.mockResolvedValue([]);
});

describe('LmsAttemptLifecycleService.createDraft edges', () => {
  it('checks the file purpose profile for a file-upload policy before anything is written', async () => {
    (loadLearnerContext as jest.Mock).mockResolvedValue(
      ctx({ submission_format: 'file_upload' }),
    );
    await svc.createDraft('u1', 'a1', dto, 'key');
    expect(assertFilePurposesEnabled).toHaveBeenCalledTimes(1);
  });

  it('replays a committed intent without validating or writing', async () => {
    const view = { id: 'prior' };
    (replayAttemptIntent as jest.Mock).mockResolvedValue(view);
    await expect(svc.createDraft('u1', 'a1', dto, 'key')).resolves.toBe(view);
    expect(validateLmsDraftPayload).not.toHaveBeenCalled();
    expect(raceToNull).not.toHaveBeenCalled();
  });

  it('emits an invalid-payload signal with tenant and assignment only, and rethrows the validation error', async () => {
    const boom = new Error('invalid payload');
    (validateLmsDraftPayload as jest.Mock).mockImplementationOnce(() => {
      throw boom;
    });
    await expect(svc.createDraft('u1', 'a1', dto, 'key')).rejects.toBe(boom);
    expect(emitLmsSignal).toHaveBeenCalledWith('submission_payload_invalid', {
      tenant_id: 't1',
      assignment_id: 'a1',
    });
    expect(raceToNull).not.toHaveBeenCalled();
  });

  it('refuses a new draft once every attempt is used, but a draft in progress may continue', async () => {
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([
      { id: 'x', state: 'submitted' },
    ] as never);
    await expect(svc.createDraft('u1', 'a1', dto, 'key')).rejects.toMatchObject(
      {
        response: expect.objectContaining({
          code: ErrorCode.SUBMISSION_ATTEMPTS_EXHAUSTED,
        }),
      },
    );
    expect(prisma.lms_assignment_attempts.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', assignment_id: 'a1', student_id: 's1' },
        take: 50,
      }),
    );
    prisma.lms_assignment_attempts.findMany.mockResolvedValue([
      { id: 'd', state: 'draft', current_version_no: 1 },
    ] as never);
    await expect(svc.createDraft('u1', 'a1', dto, 'key')).resolves.toEqual({
      view: true,
    });
    expect(loadSubmitView).toHaveBeenCalledWith(prisma, 't1', 'a1', 'v1');
  });

  it('answers the concurrent winner, or a state-invalid error, when the transaction race is lost', async () => {
    (raceToNull as jest.Mock).mockResolvedValue(null);
    const view = { id: 'winner' };
    (replayAttemptIntent as jest.Mock)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(view);
    await expect(svc.createDraft('u1', 'a1', dto, 'key')).resolves.toBe(view);
    await expect(svc.createDraft('u1', 'a1', dto, 'key')).rejects.toMatchObject(
      {
        response: expect.objectContaining({
          code: ErrorCode.SUBMISSION_ATTEMPT_STATE_INVALID,
        }),
      },
    );
  });
});
