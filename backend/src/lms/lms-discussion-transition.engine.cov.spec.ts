import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LmsDiscussionTransitionEngine,
  lmsTransitionView,
} from './lms-discussion-transition.engine';

describe('LmsDiscussionTransitionEngine', () => {
  const findFirst = jest.fn();
  const create = jest.fn();
  const tx = { lms_discussion_transitions: { findFirst, create } };
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  const engine = new LmsDiscussionTransitionEngine(prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('runs work inside a transaction', async () => {
    await expect(engine.run(async () => 'ok')).resolves.toBe('ok');
  });

  it('replays a matching intent and refuses a different digest', async () => {
    findFirst.mockResolvedValueOnce(null);
    await expect(
      engine.replay(tx as never, 't1', 'idem-test-1', 'd1'),
    ).resolves.toBeNull();
    const prior = { request_digest: 'd1', id: 'tr-1' };
    findFirst.mockResolvedValueOnce(prior);
    await expect(
      engine.replay(tx as never, 't1', 'idem-test-1', 'd1'),
    ).resolves.toBe(prior);
    findFirst.mockResolvedValueOnce({ request_digest: 'other' });
    await expect(
      engine.replay(tx as never, 't1', 'idem-test-1', 'd1'),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_DISCUSSION_INTENT_CONFLICT,
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', intent_id: 'idem-test-1' },
    });
  });

  it('reads the current version, the latest operation, and a stale base', async () => {
    findFirst.mockResolvedValueOnce(null);
    await expect(
      engine.currentVersion(tx as never, 't1', 'org-1', 'topic', 'o1'),
    ).resolves.toBe(1);
    findFirst.mockResolvedValueOnce({ result_version: 4 });
    await expect(
      engine.currentVersion(tx as never, 't1', 'org-1', 'topic', 'o1'),
    ).resolves.toBe(4);
    findFirst.mockResolvedValueOnce({ id: 'latest' });
    await expect(
      engine.latest(tx as never, 't1', 'org-1', 'topic', 'o1', ['publish']),
    ).resolves.toEqual({ id: 'latest' });
    findFirst.mockResolvedValueOnce({ result_version: 2 });
    await expect(
      engine.assertBase(tx as never, 't1', 'org-1', 'topic', 'o1', 2),
    ).resolves.toBe(2);
    findFirst.mockResolvedValueOnce({ result_version: 3 });
    await expect(
      engine.assertBase(tx as never, 't1', 'org-1', 'topic', 'o1', 2),
    ).rejects.toBeDefined();
  });

  it('appends a state-changing row and treats a unique clash as stale', async () => {
    create.mockResolvedValueOnce({ id: 'tr-2' });
    const input = {
      tenantId: 't1',
      organizationId: 'org-1',
      operation: 'publish',
      objectKind: 'topic',
      objectId: 'o1',
      scopeRef: null,
      baseVersion: 1,
      stateChanging: false,
      actorId: 'u1',
      capability: 'discuss',
      reason: null,
      evidenceRef: null,
      outcome: {},
      intentId: 'idem-test-1',
      requestDigest: 'd1',
    } as never;
    await expect(engine.append(tx as never, input)).resolves.toEqual({
      id: 'tr-2',
    });
    expect(create.mock.calls[0][0].data.result_version).toBe(1);
    create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      engine.append(tx as never, { ...input, stateChanging: true }),
    ).rejects.toBeDefined();
    create.mockRejectedValueOnce(new Error('db down'));
    await expect(engine.append(tx as never, input)).rejects.toThrow('db down');
  });

  it('projects a public view without reason or evidence', () => {
    const view = lmsTransitionView({
      id: 'tr-1',
      operation: 'publish',
      object_kind: 'topic',
      object_id: 'o1',
      base_version: 1,
      result_version: 2,
      created_at: new Date('2026-01-01T00:00:00Z'),
      reason: 'hidden',
      evidence_ref: 'hidden',
    } as never);
    expect(view).toEqual({
      transition_id: 'tr-1',
      operation: 'publish',
      object_kind: 'topic',
      object_id: 'o1',
      base_version: 1,
      result_version: 2,
      recorded_at: '2026-01-01T00:00:00.000Z',
    });
  });
});
