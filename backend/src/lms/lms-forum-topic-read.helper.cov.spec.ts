import { BadRequestException, NotFoundException } from '@nestjs/common';
import { readForumTopic } from './lms-forum-topic-read.helper';
import { LMS_FORUM_CAPABILITY } from '../common/capabilities/lms-forum.capabilities';

jest.mock('./lms-forum-contribution.rows', () => ({
  ...jest.requireActual('./lms-forum-contribution.rows'),
  loadActiveForum: jest.fn(),
}));
import { loadActiveForum } from './lms-forum-contribution.rows';

const actor = {
  tenantId: 't1',
  actorId: 'u1',
  roleScope: { tenantWide: false, organizationIds: ['o1'] },
} as never;
const doc = (t: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }],
});
const d = (s: string) => new Date(s);
const topic = {
  id: 'top1',
  forum_id: 'f1',
  moderation_state: 'visible',
  current_version: 2,
  pin_state: 'none',
  lock_state: 'open',
  state_version: 1,
  created_at: d('2026-01-01T00:00:00Z'),
};
const reply = (id: string, at: string) => ({
  id,
  topic_id: 'top1',
  topic_version: 2,
  parent_reply_id: null,
  current_version: 1,
  endorsement_state: 'none',
  endorsed_version: null,
  state_version: 1,
  created_at: d(at),
});

function setup() {
  const prisma = {
    lms_topics: { findFirst: jest.fn().mockResolvedValue(topic) },
    lms_topic_versions: {
      findFirst: jest.fn().mockResolvedValue({
        title: 'Hello',
        body: doc('<b>'),
        author_id: 'a1',
      }),
    },
    lms_replies: { findMany: jest.fn().mockResolvedValue([]) },
    lms_reply_versions: { findMany: jest.fn().mockResolvedValue([]) },
    lms_topic_counters: {
      findFirst: jest.fn().mockResolvedValue({ view_count: 5, reply_count: 2 }),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  return { prisma, p: prisma as never };
}
const grants = { [LMS_FORUM_CAPABILITY.TOPIC_PIN]: ['teacher'] } as never;

beforeEach(() => {
  jest.clearAllMocks();
  (loadActiveForum as jest.Mock).mockResolvedValue({
    forum: {},
    organizationId: 'o1',
    roles: ['teacher'],
  });
});

describe('readForumTopic', () => {
  it('404s for a hidden or missing topic and for a missing current version', async () => {
    const { prisma, p } = setup();
    prisma.lms_topics.findFirst.mockResolvedValueOnce(null);
    await expect(
      readForumTopic(p, grants, actor, 'top1', {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.lms_topics.findFirst.mockResolvedValueOnce({
      ...topic,
      moderation_state: 'quarantined',
    });
    await expect(
      readForumTopic(p, grants, actor, 'top1', {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    prisma.lms_topic_versions.findFirst.mockResolvedValueOnce(null);
    await expect(
      readForumTopic(p, grants, actor, 'top1', {}),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects malformed cursors', async () => {
    const { p } = setup();
    for (const cursor of [
      '!!!',
      Buffer.from('{"t":"nope","i":"x"}').toString('base64url'),
      Buffer.from('{"t":"2026-01-01T00:00:00Z","i":5}').toString('base64url'),
      // A null timestamp is not a keyset position (new Date(null) is the epoch).
      Buffer.from('{"t":null,"i":"x"}').toString('base64url'),
    ]) {
      await expect(
        readForumTopic(p, grants, actor, 'top1', { cursor }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('renders escaped HTML, capabilities from role grants, clamped counters', async () => {
    const { p } = setup();
    const out = await readForumTopic(p, grants, actor, 'top1', {});
    expect(out.body_html).toContain('&lt;b&gt;');
    expect(out.capabilities).toEqual({
      can_pin: true,
      can_lock: false,
      can_endorse: false,
    });
    expect(out.counters).toEqual({ views: 5, replies: 2 });
    expect(out.replies).toEqual([]);
    expect(out.next_reply_cursor).toBeNull();
  });

  it('defaults counters to zero when no counter row exists and skips the view bump on a dedupe hit', async () => {
    const { prisma, p } = setup();
    prisma.lms_topic_counters.findFirst.mockResolvedValue(null);
    prisma.$executeRaw.mockResolvedValue(0);
    const out = await readForumTopic(p, grants, actor, 'top1', {});
    expect(out.counters).toEqual({ views: 0, replies: 0 });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('pages replies with a keyset cursor, scoped to tenant/school, and drops replies lacking a version', async () => {
    const { prisma, p } = setup();
    const rows = [
      reply('r1', '2026-01-02T00:00:00Z'),
      reply('r2', '2026-01-03T00:00:00Z'),
      reply('r3', '2026-01-04T00:00:00Z'),
    ];
    prisma.lms_replies.findMany.mockResolvedValue(rows);
    prisma.lms_reply_versions.findMany.mockResolvedValue([
      { reply_id: 'r1', author_id: 'a2', body: doc('one') },
    ]);
    const cursor = Buffer.from(
      JSON.stringify({ t: '2026-01-01T00:00:00.000Z', i: 'r0' }),
    ).toString('base64url');
    const out = await readForumTopic(p, grants, actor, 'top1', {
      cursor,
      limit: 2,
    } as never);
    const where = prisma.lms_replies.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      topic_id: 'top1',
      moderation_state: 'visible',
    });
    expect(where.OR).toHaveLength(2);
    expect(prisma.lms_replies.findMany.mock.calls[0][0].take).toBe(3);
    expect(out.replies.map((r) => r.id)).toEqual(['r1']);
    expect(out.replies[0].body_html).toBe('<p>one</p>');
    expect(
      JSON.parse(Buffer.from(out.next_reply_cursor!, 'base64url').toString()),
    ).toEqual({ t: '2026-01-03T00:00:00.000Z', i: 'r2' });
  });
});
