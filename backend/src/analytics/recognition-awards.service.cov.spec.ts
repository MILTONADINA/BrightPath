import { ConflictException, NotFoundException } from '@nestjs/common';
import { RecognitionAwardsService } from './recognition-awards.service';

const scope = { tenantId: 'tenant-1', organizationId: 'school-1' };
const now = new Date('2026-04-01T00:00:00Z');
const definition = {
  id: 'def-1',
  createdBy: 'creator',
  approvedBy: 'approver',
  altText: 'alt',
  consentRef: 'consent',
  effectiveFrom: new Date('2020-01-01T00:00:00Z'),
  effectiveTo: null,
  criteriaKind: 'milestone',
};

function store(over: Record<string, jest.Mock> = {}) {
  return {
    findAwardByIntent: jest.fn().mockResolvedValue(null),
    findDefinition: jest.fn().mockResolvedValue(definition),
    isConsentCurrent: jest.fn().mockResolvedValue(false),
    insertAwardVersion: jest.fn(),
    findAward: jest.fn(),
    findLatestAward: jest.fn(),
    ...over,
  };
}

describe('RecognitionAwardsService races', () => {
  it('replays the same intent and conflicts when the body differs', async () => {
    const existing = {
      id: 'award-1',
      versionNo: 1,
      definitionId: 'def-1',
      studentId: 'stu-1',
      supersedesId: null,
      state: 'PUBLISHED',
      tenantId: 'tenant-1',
      organizationId: 'school-1',
      intentId: 'idem-test-1',
      createdBy: 'actor',
    };
    const same = store({
      findAwardByIntent: jest.fn().mockResolvedValue(existing),
    });
    const svc = new RecognitionAwardsService(same as never);
    await expect(
      svc.publishAward(
        scope,
        'actor',
        {
          intentId: 'idem-test-1',
          definitionId: 'def-1',
          studentId: 'stu-1',
        },
        now,
      ),
    ).resolves.toEqual({ awardId: 'award-1', version: 1 });
    await expect(
      svc.publishAward(
        scope,
        'actor',
        {
          intentId: 'idem-test-1',
          definitionId: 'other',
          studentId: 'stu-1',
        },
        now,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('replays an intent race and rethrows when the raced row is gone or the error is not a race', async () => {
    const raced = {
      id: 'award-2',
      versionNo: 1,
      definitionId: 'def-1',
      studentId: 'stu-1',
      supersedesId: null,
      state: 'PUBLISHED',
      tenantId: 'tenant-1',
      organizationId: 'school-1',
      intentId: 'idem-test-1',
      createdBy: 'actor',
    };
    const memory = store({
      isConsentCurrent: jest.fn().mockResolvedValue(true),
      insertAwardVersion: jest
        .fn()
        .mockRejectedValue(new Error('INTENT_ALREADY_RECORDED')),
      findAwardByIntent: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(raced),
    });
    const svc = new RecognitionAwardsService(memory as never);
    await expect(
      svc.publishAward(
        scope,
        'actor',
        {
          intentId: 'idem-test-1',
          definitionId: 'def-1',
          studentId: 'stu-1',
        },
        now,
      ),
    ).resolves.toEqual({ awardId: 'award-2', version: 1 });

    const gone = store({
      isConsentCurrent: jest.fn().mockResolvedValue(true),
      insertAwardVersion: jest
        .fn()
        .mockRejectedValue(new Error('INTENT_ALREADY_RECORDED')),
    });
    await expect(
      new RecognitionAwardsService(gone as never).publishAward(
        scope,
        'actor',
        {
          intentId: 'idem-test-1',
          definitionId: 'def-1',
          studentId: 'stu-1',
        },
        now,
      ),
    ).rejects.toThrow('INTENT_ALREADY_RECORDED');

    const other = store({
      isConsentCurrent: jest.fn().mockResolvedValue(true),
      insertAwardVersion: jest.fn().mockRejectedValue(new Error('db down')),
    });
    await expect(
      new RecognitionAwardsService(other as never).publishAward(
        scope,
        'actor',
        {
          intentId: 'idem-test-1',
          definitionId: 'def-1',
          studentId: 'stu-1',
        },
        now,
      ),
    ).rejects.toThrow('db down');
  });

  it('corrects only the latest award and refuses a reused intent', async () => {
    const prior = {
      id: 'award-1',
      versionNo: 1,
      definitionId: 'def-1',
      studentId: 'stu-1',
      supersedesId: null,
      state: 'PUBLISHED' as const,
      tenantId: 'tenant-1',
      organizationId: 'school-1',
      intentId: 'old',
      createdBy: 'actor',
    };
    const memory = store({
      findAward: jest.fn().mockResolvedValue(prior),
      findLatestAward: jest.fn().mockResolvedValue(prior),
      insertAwardVersion: jest.fn(),
    });
    const svc = new RecognitionAwardsService(memory as never);
    const corrected = await svc.correctAward(
      scope,
      'actor',
      'award-1',
      { intentId: 'idem-test-2', reason: 'fix' },
      now,
    );
    expect(corrected.version).toBe(2);
    expect(memory.insertAwardVersion).toHaveBeenCalledWith(
      scope,
      expect.objectContaining({
        state: 'CORRECTED',
        supersedesId: 'award-1',
        versionNo: 2,
      }),
      now,
      'fix',
    );

    memory.findAward.mockResolvedValue(null);
    await expect(
      svc.correctAward(
        scope,
        'actor',
        'missing',
        { intentId: 'idem-test-3', reason: 'x' },
        now,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    memory.findAward.mockResolvedValue(prior);
    memory.findLatestAward.mockResolvedValue({ ...prior, id: 'newer' });
    await expect(
      svc.correctAward(
        scope,
        'actor',
        'award-1',
        { intentId: 'idem-test-4', reason: 'x' },
        now,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    memory.findAwardByIntent.mockResolvedValue({
      ...prior,
      id: 'replay',
      versionNo: 2,
      supersedesId: 'award-1',
    });
    await expect(
      svc.correctAward(
        scope,
        'actor',
        'award-1',
        { intentId: 'idem-test-1', reason: 'x' },
        now,
      ),
    ).resolves.toEqual({
      awardId: 'replay',
      version: 2,
    });
    memory.findAwardByIntent.mockResolvedValue({
      ...prior,
      supersedesId: 'other',
    });
    await expect(
      svc.correctAward(
        scope,
        'actor',
        'award-1',
        { intentId: 'idem-test-1', reason: 'x' },
        now,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
