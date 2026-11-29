import { Prisma } from '@prisma/client';
import { ActivitiesRecognitionService } from './activities-recognition.service';
import { ActivitiesResultsService } from './activities-results.service';
import { ActivitiesResultCorrectionService } from './activities-result-correction.service';
import {
  replayRecognitionRecord,
  replayResultRecord,
  resultCorrectionView,
} from './activities-result-replay.helper';
import { ErrorCode } from '../common/errors/error-codes';

const scope = { tenantId: 't1', organizationId: 'o1' } as never;
const dup = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });
const find = (v: unknown) => ({ findFirst: jest.fn().mockResolvedValue(v) });

describe('replay helpers', () => {
  const version = { value: 'gold', source_ref: 'ref', recorded_by: 'u1' };
  const bound = {
    actorUserId: 'u1',
    value: 'gold',
    source_ref: 'ref',
    resultId: null,
  };

  it('replayResultRecord conflicts when the intent belongs to another participation', async () => {
    const prisma = { activity_results: find({ participation_id: 'other' }) };
    const row = { result_id: 'r1', version: 1, ...version };
    await expect(
      replayResultRecord(prisma as never, scope, row, {
        ...bound,
        participationId: 'p1',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ACTIVITY_INTENT_CONFLICT,
    });
    expect(prisma.activity_results.findFirst.mock.calls[0][0].where).toEqual({
      id: 'r1',
      tenant_id: 't1',
      organization_id: 'o1',
    });
    const missing = { activity_results: find(null) };
    await expect(
      replayResultRecord(missing as never, scope, row, {
        ...bound,
        participationId: 'p1',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ACTIVITY_INTENT_CONFLICT,
    });
  });

  it('replayResultRecord returns the original for a matching participation or a correction replay', async () => {
    const prisma = { activity_results: find({ participation_id: 'p1' }) };
    const row = { result_id: 'r1', version: 2, ...version };
    await expect(
      replayResultRecord(prisma as never, scope, row, {
        ...bound,
        participationId: 'p1',
      }),
    ).resolves.toEqual({
      result_id: 'r1',
      version: 2,
      recognition: 'WITHHELD',
    });
    await expect(
      replayResultRecord(
        {} as never,
        scope,
        { ...row, version: 3 },
        { ...bound, participationId: null, resultId: 'r1' },
      ),
    ).resolves.toMatchObject({ version: 3 });
  });

  it('replayResultRecord conflicts for another actor, digest or corrected result', async () => {
    const row = { result_id: 'r1', version: 2, ...version };
    for (const other of [
      { actorUserId: 'u2' },
      { value: 'silver' },
      { source_ref: 'x' },
      { resultId: 'r2' },
    ]) {
      await expect(
        replayResultRecord({} as never, scope, row, {
          ...bound,
          participationId: null,
          ...other,
        }),
      ).rejects.toMatchObject({ code: ErrorCode.ACTIVITY_INTENT_CONFLICT });
    }
  });

  it('replayRecognitionRecord conflicts for another result, audience or actor', () => {
    const row = {
      id: 'g',
      result_id: 'y',
      state: 'PUBLISHED',
      audience: 'family',
      published_by: 'u1',
    };
    const input = { audience: 'family' };
    expect(() =>
      replayRecognitionRecord({ ...row, result_id: 'x' }, 'y', input, 'u1'),
    ).toThrow();
    expect(() =>
      replayRecognitionRecord(row, 'y', { audience: 'public' }, 'u1'),
    ).toThrow();
    expect(() => replayRecognitionRecord(row, 'y', input, 'u2')).toThrow();
    expect(replayRecognitionRecord(row, 'y', input, 'u1')).toMatchObject({
      recognition_id: 'g',
    });
  });
});

describe('ActivitiesRecognitionService', () => {
  function build(withdrawRow?: unknown) {
    const prisma = {
      activity_results: find({ id: 'r1', participation_id: 'pp1' }),
      activity_recognitions: find(withdrawRow ?? null),
      activity_participation_records: find({ learner_id: 'l1' }),
      $transaction: jest.fn(),
      audit_logs: { create: jest.fn() },
    };
    const facts = {
      readConsent: jest.fn().mockResolvedValue({
        state: 'GRANTED',
        consentRef: 'c1',
        checkedAt: new Date(),
        grantedAudience: 'family',
      }),
    };
    return {
      prisma,
      service: new ActivitiesRecognitionService(
        prisma as never,
        facts as never,
      ),
    };
  }
  const input = { audience: 'family', intent_id: 'i1', reason: 'r' } as never;

  it('maps a duplicate recognition race to already-exists, rethrows others', async () => {
    const a = build();
    a.prisma.$transaction.mockRejectedValue(dup());
    await expect(
      a.service.publish(scope, 'u1', 'r1', input),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_ALREADY_EXISTS });
    const err = new Error('x');
    const b = build();
    b.prisma.$transaction.mockRejectedValue(err);
    await expect(b.service.publish(scope, 'u1', 'r1', input)).rejects.toBe(err);
  });

  it('withdraw: replays the same intent, rejects a not-published row, aborts when no row moved', async () => {
    const replayed = build({
      id: 'g1',
      state: 'WITHDRAWN',
      withdraw_intent_id: 'i1',
    });
    await expect(
      replayed.service.withdraw(scope, 'u1', 'g1', input),
    ).resolves.toEqual({ recognition_id: 'g1', state: 'WITHDRAWN' });
    const gone = build({
      id: 'g1',
      state: 'WITHDRAWN',
      withdraw_intent_id: 'other',
    });
    await expect(
      gone.service.withdraw(scope, 'u1', 'g1', input),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_ALREADY_EXISTS });
    const racy = build({
      id: 'g1',
      state: 'PUBLISHED',
      withdraw_intent_id: null,
    });
    const tx = {
      activity_recognitions: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      audit_logs: { create: jest.fn() },
    };
    racy.prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    await expect(
      racy.service.withdraw(scope, 'u1', 'g1', input),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_ALREADY_EXISTS });
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});

describe('ActivitiesResultsService.recordResult races', () => {
  const input = {
    participation_id: 'pp1',
    intent_id: 'i1',
    value: 'gold',
    source_ref: 'ref',
  } as never;
  function build(raced: unknown) {
    const versions = {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(raced),
    };
    const prisma = {
      activity_events: find({ id: 'e1', activity_id: 'a1' }),
      activity_result_versions: versions,
      activity_participation_records: find({
        id: 'pp1',
        activity_id: 'a1',
        status: 'enrolled',
      }),
      activity_results: find({ participation_id: 'pp1' }),
      $transaction: jest.fn().mockRejectedValue(dup()),
    };
    return { prisma, service: new ActivitiesResultsService(prisma as never) };
  }

  it('returns the raced winner when the same intent committed concurrently', async () => {
    const { service } = build({
      result_id: 'r9',
      version: 1,
      value: 'gold',
      source_ref: 'ref',
      recorded_by: 'u1',
    });
    await expect(
      service.recordResult(scope, 'u1', 'e1', input),
    ).resolves.toEqual({
      result_id: 'r9',
      version: 1,
      recognition: 'WITHHELD',
    });
  });

  it('reports a result already recorded when no intent matches after the race', async () => {
    const { service } = build(null);
    await expect(
      service.recordResult(scope, 'u1', 'e1', input),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_ALREADY_EXISTS });
  });

  it('rethrows a non-unique transaction failure', async () => {
    const { service, prisma } = build(null);
    const err = new Error('db');
    prisma.$transaction.mockRejectedValue(err);
    await expect(service.recordResult(scope, 'u1', 'e1', input)).rejects.toBe(
      err,
    );
  });
});

describe('ActivitiesResultCorrectionService race', () => {
  function build(error: unknown) {
    const prisma = {
      activity_results: find({ id: 'r1' }),
      activity_result_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({ version: 1 }),
      },
      $transaction: jest.fn().mockRejectedValue(error),
      audit_logs: { create: jest.fn() },
    };
    const facts = {
      readConfiguredCorrector: jest.fn().mockResolvedValue('u1'),
    };
    return new ActivitiesResultCorrectionService(
      prisma as never,
      facts as never,
    );
  }
  const input = {
    base_version: 1,
    intent_id: 'i1',
    value: 'v',
    reason: 'r',
    source_ref: 's',
  } as never;

  it('a concurrent correction is a stale-source conflict', async () => {
    await expect(
      build(dup()).correctResult(scope, 'u1', 'r1', input),
    ).rejects.toMatchObject({ code: ErrorCode.ACTIVITY_STALE_SOURCE });
  });

  it('other failures propagate', async () => {
    const err = new Error('db');
    await expect(
      build(err).correctResult(scope, 'u1', 'r1', input),
    ).rejects.toBe(err);
  });
});

describe('resultCorrectionView', () => {
  it('answers the stored correction and refuses a version that corrects nothing', () => {
    expect(
      resultCorrectionView({
        result_id: 'r1',
        version: 2,
        corrects_version: 1,
      }),
    ).toEqual({ result_id: 'r1', version: 2, corrects_version: 1 });
    let refused: unknown;
    try {
      resultCorrectionView({
        result_id: 'r1',
        version: 1,
        corrects_version: null,
      });
    } catch (error) {
      refused = error;
    }
    expect(refused).toMatchObject({ code: ErrorCode.ACTIVITY_INTENT_CONFLICT });
  });
});
