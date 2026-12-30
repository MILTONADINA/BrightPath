import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { LmsAssignmentResultService } from './lms-assignment-result.service';

jest.mock('../lms-assignment-journey.helper', () => ({
  assertJourneyStaffAuthority: jest.fn(),
  assertSameIntent: jest.fn((stored: string, digest: string) => {
    if (stored !== digest)
      throw Object.assign(new Error('reused'), {
        code: 'LMS.ASSIGNMENT.INTENT_REUSED',
      });
  }),
  isUniqueViolation: (error: { code?: string }) => error?.code === 'P2002',
  journeyDigest: jest.fn(() => 'digest-1'),
  journeyNotFound: () =>
    Object.assign(new Error('missing'), { code: 'LMS.ASSIGNMENT.NOT_FOUND' }),
  journeyPageSize: jest.fn(() => 25),
  resolveJourneyAssignment: jest.fn(),
  resolveJourneyLearner: jest.fn(),
}));
jest.mock('./lms-assignment-result.helper', () => ({
  LEARNER_VISIBLE_RESULT_STATES: ['released'],
  boundedScore: jest.fn(() => '9'),
  resolveScopedAttempt: jest.fn(),
  resultStateFor: jest.fn(() => 'released'),
  resultView: jest.fn((row: { id: string }) => ({ resultId: row.id })),
  writeResult: jest.fn(async () => ({
    id: 'res-1',
    result_version: 2,
    state: 'released',
  })),
}));
jest.mock('./lms-assignment-attempt.helper', () => ({
  attemptMaxScore: jest.fn(),
}));

const journey = jest.requireMock('../lms-assignment-journey.helper');
const resultHelper = jest.requireMock('./lms-assignment-result.helper');
const attempt = jest.requireMock('./lms-assignment-attempt.helper');

const scope = { organizationId: 'org-1' };
const dto = {
  intent_id: 'idem-test-1',
  score: '9',
  action: 'release',
  baseResultVersion: 0,
  feedback: 'ok',
};

describe('LmsAssignmentResultService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resultHelper.resolveScopedAttempt.mockResolvedValue({
      scope,
      attempt: { policy_version: 1, student_id: 'stu-1' },
    });
    journey.resolveJourneyAssignment.mockResolvedValue(scope);
    journey.resolveJourneyLearner.mockResolvedValue({ studentId: 'stu-1' });
    attempt.attemptMaxScore.mockResolvedValue({ maxScore: '10' });
  });

  function prisma(over: Record<string, unknown> = {}) {
    return {
      assignment_results: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      lms_assignment_attempts: { findMany: jest.fn().mockResolvedValue([]) },
      assignment_result_reads: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn(),
      },
      $transaction: (fn: (tx: unknown) => Promise<unknown>) => fn({}),
      ...over,
    };
  }

  it('records a result, replays the same intent, and refuses a stale base', async () => {
    const db = prisma();
    const service = new LmsAssignmentResultService(db as never);
    await expect(
      service.record('tenant-1', 'actor-1', 'att-1', dto as never),
    ).resolves.toEqual({
      replayed: false,
      body: { resultId: 'res-1', resultVersion: 2, state: 'released' },
    });
    db.assignment_results.findFirst.mockResolvedValueOnce({
      id: 'res-1',
      result_version: 1,
      state: 'released',
      effect_digest: 'digest-1',
    });
    await expect(
      service.record('tenant-1', 'actor-1', 'att-1', dto as never),
    ).resolves.toEqual({
      replayed: true,
      body: { resultId: 'res-1', resultVersion: 1, state: 'released' },
    });
    db.assignment_results.findFirst.mockReset();
    db.assignment_results.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'old', result_version: 4 });
    await expect(
      service.record('tenant-1', 'actor-1', 'att-1', dto as never),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_ASSIGNMENT_STALE_BASE_RESULT,
    });
  });

  it('maps a unique violation back to the replay or a stale base', async () => {
    const unique = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 't',
    });
    const db = prisma({ $transaction: jest.fn().mockRejectedValue(unique) });
    db.assignment_results.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ result_version: 0 })
      .mockResolvedValueOnce({
        id: 'res-9',
        result_version: 2,
        state: 'released',
        effect_digest: 'digest-1',
      });
    const service = new LmsAssignmentResultService(db as never);
    await expect(
      service.record('tenant-1', 'actor-1', 'att-1', dto as never),
    ).resolves.toMatchObject({ replayed: true });

    const lost = prisma({
      $transaction: jest.fn().mockRejectedValue(new Error('boom')),
    });
    await expect(
      new LmsAssignmentResultService(lost as never).record(
        'tenant-1',
        'actor-1',
        'att-1',
        dto as never,
      ),
    ).rejects.toThrow('boom');
    attempt.attemptMaxScore.mockResolvedValue({ maxScore: null });
    await expect(
      new LmsAssignmentResultService(prisma() as never).record(
        'tenant-1',
        'actor-1',
        'att-1',
        dto as never,
      ),
    ).rejects.toMatchObject({
      code: 'LMS.ASSIGNMENT.NOT_FOUND',
    });
  });

  it('lists history, learner results and records a read inside the school', async () => {
    const db = prisma();
    db.assignment_results.findMany.mockResolvedValue([{ id: 'res-1' }]);
    const service = new LmsAssignmentResultService(db as never);
    await expect(
      service.history('tenant-1', 'actor-1', 'att-1', { limit: 10 } as never),
    ).resolves.toEqual({
      data: [{ resultId: 'res-1' }],
      nextCursor: null,
    });
    db.lms_assignment_attempts.findMany.mockResolvedValue([{ id: 'att-1' }]);
    db.assignment_result_reads.findMany.mockResolvedValue([
      { result_id: 'res-1', read_at: new Date('2026-01-01T00:00:00.000Z') },
    ]);
    const learner = await service.learnerResults('tenant-1', 'user-1', 'asg-1');
    expect(learner.data[0]).toEqual({
      resultId: 'res-1',
      readAt: '2026-01-01T00:00:00.000Z',
    });

    db.assignment_results.findFirst.mockResolvedValue(null);
    await expect(
      service.markRead('tenant-1', 'user-1', 'res-1'),
    ).rejects.toMatchObject({ code: 'LMS.ASSIGNMENT.NOT_FOUND' });
    db.assignment_results.findFirst.mockResolvedValue({
      id: 'res-1',
      attempt_id: 'att-1',
      organization_id: 'other',
    });
    await expect(
      service.markRead('tenant-1', 'user-1', 'res-1'),
    ).rejects.toMatchObject({ code: 'LMS.ASSIGNMENT.NOT_FOUND' });
    db.assignment_results.findFirst.mockResolvedValue({
      id: 'res-1',
      attempt_id: 'att-1',
      organization_id: 'org-1',
    });
    resultHelper.resolveScopedAttempt.mockResolvedValue({
      scope,
      attempt: { student_id: 'other' },
    });
    await expect(
      service.markRead('tenant-1', 'user-1', 'res-1'),
    ).rejects.toMatchObject({ code: 'LMS.ASSIGNMENT.NOT_FOUND' });
    resultHelper.resolveScopedAttempt.mockResolvedValue({
      scope,
      attempt: { student_id: 'stu-1' },
    });
    await service.markRead('tenant-1', 'user-1', 'res-1');
    expect(db.assignment_result_reads.createMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            tenant_id: 'tenant-1',
            student_id: 'stu-1',
            result_id: 'res-1',
          }),
        ],
        skipDuplicates: true,
      }),
    );
  });
});
