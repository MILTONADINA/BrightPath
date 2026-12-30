import { NotFoundException } from '@nestjs/common';
import { createForumTopic } from './lms-forum-topic-create.helper';
import { createTopicReply } from './lms-forum-reply-create.helper';
import { forumEffectDigest } from './lms-forum-lifecycle.helper';
import { parseRichText } from './lms-rich-text.helper';

jest.mock('./lms-forum-contribution.rows', () => ({
  ...jest.requireActual('./lms-forum-contribution.rows'),
  loadActiveForum: jest.fn(),
  audienceRelationshipVersion: jest.fn(() => 3),
}));
import { loadActiveForum } from './lms-forum-contribution.rows';

const actor = {
  tenantId: 't1',
  actorId: 'u1',
  roleScope: { tenantWide: false, organizationIds: ['o1'] },
} as never;
const body = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hi' }] }],
};
const intent = '11111111-1111-4111-8111-111111111111';

function makePrisma() {
  const tx = {
    lms_topics: { create: jest.fn() },
    lms_topic_versions: { create: jest.fn() },
    lms_topic_counters: { create: jest.fn() },
    lms_replies: { create: jest.fn() },
    lms_reply_versions: { create: jest.fn() },
    $executeRaw: jest.fn(),
  };
  const prisma = {
    lms_topics: { findFirst: jest.fn() },
    lms_replies: { findFirst: jest.fn() },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma: prisma as never, p: prisma, tx };
}

beforeEach(() => {
  jest.clearAllMocks();
  (loadActiveForum as jest.Mock).mockResolvedValue({
    forum: {},
    organizationId: 'o1',
    roles: ['teacher'],
  });
});

describe('createForumTopic replay semantics', () => {
  const dto = { title: 'T', body, intent_id: intent } as never;
  const digest = () =>
    forumEffectDigest({
      op: 'topic.create',
      forum_id: 'f1',
      title: 'T',
      body: parseRichText(body),
    });
  const row = (d: string) => ({
    id: 'top1',
    forum_id: 'f1',
    current_version: 1,
    pin_state: 'none',
    lock_state: 'open',
    state_version: 1,
    create_effect_digest: d,
  });

  it('creates version 1, counters and topic in one scoped transaction', async () => {
    const { prisma, p, tx } = makePrisma();
    p.lms_topics.findFirst.mockResolvedValue(null);
    tx.lms_topics.create.mockResolvedValue(row(digest()));
    const out = await createForumTopic(prisma, actor, 'f1', dto);
    expect(out).toMatchObject({ id: 'top1', forum_id: 'f1' });
    expect(tx.lms_topic_versions.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      version: 1,
      title: 'T',
    });
  });

  it('replays a prior identical intent without writing', async () => {
    const { prisma, p } = makePrisma();
    p.lms_topics.findFirst.mockResolvedValue(row(digest()));
    const out = await createForumTopic(prisma, actor, 'f1', dto);
    expect(out.id).toBe('top1');
    expect(p.$transaction).not.toHaveBeenCalled();
    expect(p.lms_topics.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      create_intent_id: intent,
    });
  });

  it('refuses an intent reused with a different effect', async () => {
    const { prisma, p } = makePrisma();
    p.lms_topics.findFirst.mockResolvedValue(row('other'));
    await expect(
      createForumTopic(prisma, actor, 'f1', dto),
    ).rejects.toMatchObject({ code: expect.stringContaining('REUSED') });
  });

  it('resolves a P2002 race to the stored winner', async () => {
    const { prisma, p, tx } = makePrisma();
    p.lms_topics.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row(digest()));
    tx.lms_topics.create.mockRejectedValue({ code: 'P2002' });
    await expect(
      createForumTopic(prisma, actor, 'f1', dto),
    ).resolves.toMatchObject({ id: 'top1' });
  });

  it('rethrows a P2002 with no winner and any non-P2002 error', async () => {
    const { prisma, p, tx } = makePrisma();
    p.lms_topics.findFirst.mockResolvedValue(null);
    tx.lms_topics.create.mockRejectedValueOnce({ code: 'P2002' });
    await expect(createForumTopic(prisma, actor, 'f1', dto)).rejects.toEqual({
      code: 'P2002',
    });
    tx.lms_topics.create.mockRejectedValueOnce(new Error('x'));
    await expect(createForumTopic(prisma, actor, 'f1', dto)).rejects.toThrow(
      'x',
    );
  });
});

describe('createTopicReply', () => {
  const dto = (extra = {}) => ({ body, intent_id: intent, ...extra }) as never;
  const topic = {
    id: 'top1',
    forum_id: 'f1',
    moderation_state: 'visible',
    lock_state: 'open',
    current_version: 2,
  };
  const digest = (parent?: string) =>
    forumEffectDigest({
      op: 'reply.create',
      topic_id: 'top1',
      parent_reply_id: parent,
      body: parseRichText(body),
    });
  const reply = (d: string) => ({
    id: 'r1',
    topic_id: 'top1',
    topic_version: 2,
    parent_reply_id: null,
    current_version: 1,
    endorsement_state: 'none',
    endorsed_version: null,
    state_version: 1,
    create_effect_digest: d,
  });

  it('answers the uniform 404 for a missing topic', async () => {
    const { prisma, p } = makePrisma();
    p.lms_topics.findFirst.mockResolvedValue(null);
    await expect(
      createTopicReply(prisma, actor, 'top1', dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(p.lms_topics.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      organization_id: { in: ['o1'] },
    });
  });

  it('refuses a locked topic', async () => {
    const { prisma, p } = makePrisma();
    p.lms_topics.findFirst.mockResolvedValue({
      ...topic,
      lock_state: 'locked',
    });
    await expect(
      createTopicReply(prisma, actor, 'top1', dto()),
    ).rejects.toMatchObject({ code: 'LMS.TOPIC.LOCKED' });
  });

  it('404s when the parent is not a visible reply of the same topic and school', async () => {
    const { prisma, p } = makePrisma();
    p.lms_topics.findFirst.mockResolvedValue(topic);
    p.lms_replies.findFirst.mockResolvedValue(null);
    await expect(
      createTopicReply(prisma, actor, 'top1', dto({ parent_reply_id: 'p1' })),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(p.lms_replies.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      topic_id: 'top1',
      id: 'p1',
      moderation_state: 'visible',
    });
  });

  it('creates reply, version and bounded counter in one transaction', async () => {
    const { prisma, p, tx } = makePrisma();
    p.lms_topics.findFirst.mockResolvedValue(topic);
    p.lms_replies.findFirst
      .mockResolvedValueOnce({ id: 'p1' })
      .mockResolvedValueOnce(null);
    tx.lms_replies.create.mockResolvedValue(reply(digest('p1')));
    const out = await createTopicReply(
      prisma,
      actor,
      'top1',
      dto({ parent_reply_id: 'p1' }),
    );
    expect(out.id).toBe('r1');
    expect(tx.lms_replies.create.mock.calls[0][0].data).toMatchObject({
      topic_version: 2,
      parent_reply_id: 'p1',
      created_by: 'u1',
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('replays an identical prior intent and refuses a different one', async () => {
    const { prisma, p } = makePrisma();
    p.lms_topics.findFirst.mockResolvedValue(topic);
    p.lms_replies.findFirst.mockResolvedValueOnce(reply(digest()));
    await expect(
      createTopicReply(prisma, actor, 'top1', dto()),
    ).resolves.toMatchObject({ id: 'r1' });
    p.lms_replies.findFirst.mockResolvedValueOnce(reply('other'));
    await expect(
      createTopicReply(prisma, actor, 'top1', dto()),
    ).rejects.toMatchObject({ code: expect.stringContaining('REUSED') });
  });

  it('resolves a P2002 race to the winner, rethrows otherwise', async () => {
    const { prisma, p, tx } = makePrisma();
    p.lms_topics.findFirst.mockResolvedValue(topic);
    p.lms_replies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(reply(digest()));
    tx.lms_replies.create.mockRejectedValue({ code: 'P2002' });
    await expect(
      createTopicReply(prisma, actor, 'top1', dto()),
    ).resolves.toMatchObject({ id: 'r1' });
    p.lms_replies.findFirst.mockResolvedValue(null);
    await expect(
      createTopicReply(prisma, actor, 'top1', dto()),
    ).rejects.toEqual({ code: 'P2002' });
    tx.lms_replies.create.mockRejectedValue(new Error('boom'));
    await expect(
      createTopicReply(prisma, actor, 'top1', dto()),
    ).rejects.toThrow('boom');
  });
});
