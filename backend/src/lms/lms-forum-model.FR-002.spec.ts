import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LMS_FORUM_CAPABILITY } from '../common/capabilities/lms-forum.capabilities';
import {
  FORUM,
  ME,
  NO_GRANTS,
  OTHER_S,
  TOPIC,
  doc,
  forumRow,
  grantsFor,
  prismaMock,
  teacher,
  topicRow,
} from './lms-forum-model-fixtures.spec-helper';
import { createForumTopic } from './lms-forum-topic-create.helper';
import { applyTopicTransition } from './lms-forum-topic-transition.helper';
import {
  RICH_TEXT_MAX_DEPTH,
  RICH_TEXT_MAX_NODES,
  parseRichText,
  renderRichText,
} from './lms-rich-text.helper';

const codeOf = (e: unknown) => (e as DomainException).code;
const dto = { reason: 'exam week', intent_id: 'intent-2001', base_version: 1 };

describe('FR-002 versioned safe rich-text topics with attributable pin/lock', () => {
  it('renders script, handlers and markup in text as inert escaped text', () => {
    const html = renderRichText(
      doc('<script>alert(1)</script><img src=x onerror=alert(1)>'),
    );
    expect(html).toBe(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt;&lt;img src=x onerror=alert(1)&gt;</p>',
    );
    // No live tag and no handler inside any real tag; the escaped text itself
    // legitimately contains the inert characters "onerror=".
    expect(html).not.toMatch(/<script|<img/i);
    expect(html).not.toMatch(/<[^>]*\bon[a-z]+=/i);
  });

  it('refuses unknown nodes, attributes, link marks and javascript links', () => {
    const hostile = [
      { type: 'doc', content: [{ type: 'script', content: [] }] },
      {
        type: 'doc',
        content: [{ type: 'paragraph', attrs: { onclick: 'x' }, content: [] }],
      },
      doc({
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'x',
            marks: [{ type: 'link', href: 'javascript:alert(1)' }],
          },
        ],
      }),
      doc({ type: 'link', content: [{ type: 'text', text: 'x' }] }),
    ];
    for (const input of hostile) {
      expect(() => parseRichText(input)).toThrow(DomainException);
    }
  });

  it('enforces the depth and node bounds', () => {
    let deep: Record<string, unknown> = { type: 'text', text: 'x' };
    for (let i = 0; i <= RICH_TEXT_MAX_DEPTH; i++) {
      deep = { type: i % 2 ? 'bullet_list' : 'list_item', content: [deep] };
    }
    expect(() => parseRichText({ type: 'doc', content: [deep] })).toThrow(
      DomainException,
    );
    const many = doc(...Array.from({ length: RICH_TEXT_MAX_NODES }, () => 'p'));
    expect(() => parseRichText(many)).toThrow(DomainException);
  });

  it('keeps bold and italic as fixed attribute-free tags', () => {
    const html = renderRichText(
      doc({
        type: 'paragraph',
        content: [{ type: 'text', text: 'hi', marks: [{ type: 'bold' }] }],
      }),
    );
    expect(html).toBe('<p><strong>hi</strong></p>');
  });

  it('binds author and audience at creation from the server, version 1', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_topics.findFirst.mockResolvedValue(null);
    prisma.lms_topics.create.mockResolvedValue(topicRow());
    await createForumTopic(prisma as any, teacher, FORUM, {
      title: 'Homework',
      body: doc('question'),
      intent_id: 'intent-2002',
    });
    const version = prisma.lms_topic_versions.create.mock.calls[0][0].data;
    expect(version).toEqual(
      expect.objectContaining({ version: 1, author_id: ME }),
    );
    expect(version.audience_relationship_version).toMatch(
      /^rel-sha256:[0-9a-f]{64}$/,
    );
    expect(prisma.lms_topic_counters.create).toHaveBeenCalled();
  });

  it('refuses topics in a non-active forum and 404s a foreign-school forum', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValueOnce([
      forumRow({ lifecycle_state: 'suspended' }),
    ]);
    const err = await createForumTopic(prisma as any, teacher, FORUM, {
      title: 't',
      body: doc('x'),
      intent_id: 'intent-2003',
    }).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.FORUM_NOT_ACTIVE);
    prisma.$queryRaw.mockResolvedValueOnce([
      forumRow({ organization_id: OTHER_S }),
    ]);
    await expect(
      createForumTopic(prisma as any, teacher, FORUM, {
        title: 't',
        body: doc('x'),
        intent_id: 'intent-2004',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('pin and lock each need their own capability (deny by default)', async () => {
    const prisma = prismaMock();
    prisma.lms_topics.findFirst.mockResolvedValue(topicRow());
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    for (const t of ['pin', 'lock'] as const) {
      const err = await applyTopicTransition(
        prisma as any,
        NO_GRANTS,
        teacher,
        t,
        TOPIC,
        dto,
      ).catch((e) => e);
      expect(codeOf(err)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    }
    const lockOnly = grantsFor(LMS_FORUM_CAPABILITY.TOPIC_LOCK);
    const err = await applyTopicTransition(
      prisma as any,
      lockOnly,
      teacher,
      'pin',
      TOPIC,
      dto,
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a lock writes an attributable transition row with actor and reason', async () => {
    const prisma = prismaMock();
    prisma.lms_topics.findFirst
      .mockResolvedValueOnce(topicRow())
      .mockResolvedValueOnce(
        topicRow({ lock_state: 'locked', state_version: 2 }),
      );
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_contribution_transitions.findFirst.mockResolvedValue(null);
    prisma.lms_topics.updateMany.mockResolvedValue({ count: 1 });
    const out = await applyTopicTransition(
      prisma as any,
      grantsFor(LMS_FORUM_CAPABILITY.TOPIC_LOCK),
      teacher,
      'lock',
      TOPIC,
      dto,
    );
    expect(out.lock_state).toBe('locked');
    expect(
      prisma.lms_contribution_transitions.create.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        transition: 'lock',
        actor_id: ME,
        reason: 'exam week',
        base_version: 1,
        new_version: 2,
        authority: LMS_FORUM_CAPABILITY.TOPIC_LOCK,
      }),
    );
  });

  it('an invalid transition (unlock an open topic) is refused', async () => {
    const prisma = prismaMock();
    prisma.lms_topics.findFirst.mockResolvedValue(topicRow());
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_contribution_transitions.findFirst.mockResolvedValue(null);
    const err = await applyTopicTransition(
      prisma as any,
      grantsFor(LMS_FORUM_CAPABILITY.TOPIC_LOCK),
      teacher,
      'unlock',
      TOPIC,
      dto,
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.TOPIC_TRANSITION_INVALID);
  });
});
