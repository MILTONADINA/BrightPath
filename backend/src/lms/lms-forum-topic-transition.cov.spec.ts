jest.mock('./lms-forum-contribution.rows', () => ({
  intentReused: jest.fn(() => {
    throw new Error('intent-reused');
  }),
  versionConflict: jest.fn(() => {
    throw new Error('version-conflict');
  }),
  topicNotFound: jest.fn(() => {
    throw new Error('topic-not-found');
  }),
  loadActiveForum: jest.fn(async () => ({
    organizationId: 'o1',
    roles: ['r'],
  })),
  requireCapability: jest.fn(),
  schoolWhere: jest.fn(() => 'o1'),
}));
jest.mock('./lms-forum-lifecycle.helper', () => ({
  forumEffectDigest: jest.fn(() => 'digest'),
}));
jest.mock('./lms-forum-topic-create.helper', () => ({
  topicStateView: jest.fn((t: { id: string }) => ({ view: t.id })),
}));

import { applyTopicTransition } from './lms-forum-topic-transition.helper';

const actor = { tenantId: 't1', actorId: 'u1' } as never;
const dto = { intent_id: 'i1', base_version: 2, reason: 'r' } as never;
const topic = (over: Record<string, unknown> = {}) => ({
  id: 'tp1',
  forum_id: 'f1',
  moderation_state: 'visible',
  pin_state: 'unpinned',
  lock_state: 'open',
  state_version: 2,
  ...over,
});

function prismaWith(
  opts: { topic?: unknown; prior?: unknown; count?: number } = {},
) {
  const tx = {
    lms_topics: {
      updateMany: jest.fn(async () => ({ count: opts.count ?? 1 })),
      findFirst: jest.fn(async () =>
        topic({ pin_state: 'pinned', state_version: 3 }),
      ),
    },
    lms_contribution_transitions: { create: jest.fn() },
  };
  const prisma = {
    lms_topics: {
      findFirst: jest.fn(async () => ('topic' in opts ? opts.topic : topic())),
    },
    lms_contribution_transitions: {
      findFirst: jest.fn(async () => opts.prior ?? null),
    },
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { prisma: prisma as never, tx, raw: prisma };
}

describe('applyTopicTransition edges', () => {
  it('answers not-found for a topic outside the actor school or not visible', async () => {
    const out = prismaWith({ topic: null });
    await expect(
      applyTopicTransition(out.prisma, {} as never, actor, 'pin', 'tp1', dto),
    ).rejects.toThrow('topic-not-found');
    const hidden = prismaWith({
      topic: topic({ moderation_state: 'removed' }),
    });
    await expect(
      applyTopicTransition(
        hidden.prisma,
        {} as never,
        actor,
        'pin',
        'tp1',
        dto,
      ),
    ).rejects.toThrow('topic-not-found');
  });

  it('replays the committed intent without writing and refuses a reused intent', async () => {
    const same = prismaWith({ prior: { effect_digest: 'digest' } });
    expect(
      await applyTopicTransition(
        same.prisma,
        {} as never,
        actor,
        'pin',
        'tp1',
        dto,
      ),
    ).toEqual({ view: 'tp1' });
    expect(same.raw.$transaction).not.toHaveBeenCalled();
    expect(
      same.raw.lms_contribution_transitions.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          organization_id: 'o1',
          topic_id: 'tp1',
          intent_id: 'i1',
        },
      }),
    );
    const other = prismaWith({ prior: { effect_digest: 'different' } });
    await expect(
      applyTopicTransition(other.prisma, {} as never, actor, 'pin', 'tp1', dto),
    ).rejects.toThrow('intent-reused');
  });

  it('refuses a stale base version before writing', async () => {
    const h = prismaWith({ topic: topic({ state_version: 5 }) });
    await expect(
      applyTopicTransition(h.prisma, {} as never, actor, 'pin', 'tp1', dto),
    ).rejects.toThrow('version-conflict');
    expect(h.raw.$transaction).not.toHaveBeenCalled();
  });

  it('reports a version conflict when the compare-and-set loses the race and writes no transition row', async () => {
    const h = prismaWith({ count: 0 });
    await expect(
      applyTopicTransition(h.prisma, {} as never, actor, 'pin', 'tp1', dto),
    ).rejects.toThrow('version-conflict');
    expect(h.tx.lms_contribution_transitions.create).not.toHaveBeenCalled();
  });
});
