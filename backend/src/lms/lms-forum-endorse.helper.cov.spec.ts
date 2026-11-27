import { NotFoundException } from '@nestjs/common';
import {
  applyEndorsement,
  refuseSafeguardingReveal,
} from './lms-forum-endorse.helper';
import { forumEffectDigest } from './lms-forum-lifecycle.helper';
import { LMS_FORUM_CAPABILITY } from '../common/capabilities/lms-forum.capabilities';

jest.mock('./lms-forum-contribution.rows', () => ({
  ...jest.requireActual('./lms-forum-contribution.rows'),
  loadActiveForum: jest.fn(),
}));
import { loadActiveForum } from './lms-forum-contribution.rows';

const actor = {
  tenantId: 't1',
  actorId: 'u1',
  roleScope: { tenantWide: true, organizationIds: [] },
} as never;
const grants = { [LMS_FORUM_CAPABILITY.REPLY_ENDORSE]: ['teacher'] } as never;
const dto = {
  reply_version: 1,
  base_version: 4,
  reason: 'good',
  intent_id: 'intent-123',
} as never;
const reply = {
  id: 'r1',
  topic_id: 'top1',
  organization_id: 'o1',
  moderation_state: 'visible',
  endorsement_state: 'none',
  current_version: 1,
  endorsed_version: null,
  state_version: 4,
  topic_version: 1,
  parent_reply_id: null,
};

function setup() {
  const tx = {
    lms_replies: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      findFirst: jest
        .fn()
        .mockResolvedValue({
          ...reply,
          endorsement_state: 'endorsed',
          state_version: 5,
        }),
    },
    lms_contribution_transitions: { create: jest.fn() },
  };
  const prisma = {
    lms_replies: { findFirst: jest.fn().mockResolvedValue(reply) },
    lms_topics: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ forum_id: 'f1', moderation_state: 'visible' }),
    },
    lms_contribution_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, p: prisma as never, tx };
}

beforeEach(() => {
  jest.clearAllMocks();
  (loadActiveForum as jest.Mock).mockResolvedValue({
    forum: {},
    organizationId: 'o1',
    roles: ['teacher'],
  });
});

describe('applyEndorsement', () => {
  it('404s for a missing reply, a hidden reply, and a missing or hidden topic', async () => {
    const { prisma, p } = setup();
    prisma.lms_replies.findFirst.mockResolvedValueOnce(null);
    await expect(
      applyEndorsement(p, grants, actor, 'endorse', 'r1', dto),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.lms_replies.findFirst.mockResolvedValueOnce({
      ...reply,
      moderation_state: 'hidden',
    });
    await expect(
      applyEndorsement(p, grants, actor, 'endorse', 'r1', dto),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.lms_topics.findFirst.mockResolvedValueOnce(null);
    await expect(
      applyEndorsement(p, grants, actor, 'endorse', 'r1', dto),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.lms_topics.findFirst.mockResolvedValueOnce({
      forum_id: 'f1',
      moderation_state: 'quarantined',
    });
    await expect(
      applyEndorsement(p, grants, actor, 'endorse', 'r1', dto),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('requires the endorse capability and writes nothing without it', async () => {
    const { prisma, p } = setup();
    (loadActiveForum as jest.Mock).mockResolvedValue({
      forum: {},
      organizationId: 'o1',
      roles: ['student'],
    });
    await expect(
      applyEndorsement(p, grants, actor, 'endorse', 'r1', dto),
    ).rejects.toMatchObject({ code: expect.stringContaining('CAPABILITY') });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('endorses the exact version and appends the transition in one transaction', async () => {
    const { p, tx } = setup();
    const out = await applyEndorsement(p, grants, actor, 'endorse', 'r1', dto);
    expect(out.endorsement_state).toBe('endorsed');
    expect(tx.lms_replies.updateMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: 't1',
        organization_id: 'o1',
        id: 'r1',
        state_version: 4,
        endorsement_state: 'none',
      },
      data: { endorsement_state: 'endorsed', endorsed_version: 1 },
    });
    expect(
      tx.lms_contribution_transitions.create.mock.calls[0][0].data,
    ).toMatchObject({
      transition: 'endorse',
      new_version: 5,
      authority_roles: ['teacher'],
    });
  });

  it('replays an identical intent and refuses a reused intent', async () => {
    const { prisma, p } = setup();
    const digest = forumEffectDigest({
      op: 'reply.endorse',
      reply_id: 'r1',
      reply_version: 1,
      base_version: 4,
      reason: 'good',
    });
    prisma.lms_contribution_transitions.findFirst.mockResolvedValueOnce({
      effect_digest: digest,
    });
    await expect(
      applyEndorsement(p, grants, actor, 'endorse', 'r1', dto),
    ).resolves.toMatchObject({ id: 'r1' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    prisma.lms_contribution_transitions.findFirst.mockResolvedValueOnce({
      effect_digest: 'other',
    });
    await expect(
      applyEndorsement(p, grants, actor, 'endorse', 'r1', dto),
    ).rejects.toMatchObject({ code: expect.stringContaining('REUSED') });
  });

  it('refuses an invalid state transition and a stale base version', async () => {
    const { prisma, p } = setup();
    await expect(
      applyEndorsement(
        p,
        grants,
        actor,
        'revoke_endorsement' as never,
        'r1',
        dto,
      ),
    ).rejects.toMatchObject({ code: expect.stringContaining('TRANSITION') });
    prisma.lms_replies.findFirst.mockResolvedValue({
      ...reply,
      state_version: 9,
    });
    await expect(
      applyEndorsement(p, grants, actor, 'endorse', 'r1', dto),
    ).rejects.toBeDefined();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('reports a conflict when the guarded update matches no row', async () => {
    const { p, tx } = setup();
    tx.lms_replies.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      applyEndorsement(p, grants, actor, 'endorse', 'r1', dto),
    ).rejects.toBeDefined();
    expect(tx.lms_contribution_transitions.create).not.toHaveBeenCalled();
  });
});

describe('refuseSafeguardingReveal', () => {
  it('demands the capability first, then stays disabled even with it', () => {
    const g = {
      [LMS_FORUM_CAPABILITY.SAFEGUARDING_READ]: ['safeguarding_lead'],
    } as never;
    expect(() => refuseSafeguardingReveal(g, ['teacher'])).toThrow(
      'needs a capability',
    );
    expect(() => refuseSafeguardingReveal(g, ['safeguarding_lead'])).toThrow(
      'not enabled',
    );
  });
});
