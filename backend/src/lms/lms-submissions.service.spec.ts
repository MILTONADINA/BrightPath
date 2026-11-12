import { LmsSubmissionsService } from './lms-submissions.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { LmsAssignmentAttemptService } from '../assignments/journey/lms-assignment-attempt.service';
import { submitThroughJourney } from '../assignments/journey/legacy/lms-assignment-legacy-submit.helper';

jest.mock('../assignments/journey/legacy/lms-assignment-legacy-submit.helper', () => ({
  submitThroughJourney: jest.fn(),
}));

const TENANT = '00000000-0000-4000-8000-000000000001';
const LEARNER = '00000000-0000-4000-8000-000000000007';
const ASSIGNMENT = '00000000-0000-4000-8000-000000000004';
const INTENT = '00000000-0000-4000-8000-000000000009';

/**
 * Feature 64 FR-006 / FR-007: POST /lms/assignments/:id/submit owns no write of its own. It
 * delegates to the one journey attempt service through submitThroughJourney, with tenant and
 * learner from the verified principal and free-form file URLs denied.
 */
describe('LmsSubmissionsService (journey delegation)', () => {
  const prisma = {} as PrismaService;
  const attempts = { submit: jest.fn() } as unknown as LmsAssignmentAttemptService;
  const delegate = submitThroughJourney as jest.MockedFunction<typeof submitThroughJourney>;
  const service = new LmsSubmissionsService(prisma, attempts);

  beforeEach(() => delegate.mockReset());

  it('delegates to the shared journey submit with intent, text and Idempotency-Key', async () => {
    const outcome = { replayed: false, body: { attemptId: 'x' } } as never;
    delegate.mockResolvedValue(outcome);
    const out = await service.submit(
      TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, submission_text: 'answer' } as never, INTENT,
    );
    expect(out).toBe(outcome);
    expect(delegate).toHaveBeenCalledWith(prisma, attempts, {
      tenantId: TENANT,
      userId: LEARNER,
      assignmentId: ASSIGNMENT,
      intentId: INTENT,
      text: 'answer',
      idempotencyHeader: INTENT,
    });
  });

  it('passes null text when no submission text is given', async () => {
    delegate.mockResolvedValue({ replayed: true, body: {} } as never);
    await service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT } as never);
    expect(delegate.mock.calls[0][2]).toMatchObject({ text: null, idempotencyHeader: undefined });
  });

  it('denies free-form file URLs before any write (FR-007)', async () => {
    await expect(
      service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, file_urls: ['https://x'] } as never),
    ).rejects.toMatchObject({ response: expect.objectContaining({ code: 'LMS.ASSIGNMENT.LEGACY_PATH_DENIED' }) });
    expect(delegate).not.toHaveBeenCalled();
  });

  it('accepts an empty file_urls array (no URL carried)', async () => {
    delegate.mockResolvedValue({ replayed: false, body: {} } as never);
    await service.submit(TENANT, LEARNER, ASSIGNMENT, { intent_id: INTENT, file_urls: [] } as never);
    expect(delegate).toHaveBeenCalledTimes(1);
  });
});
