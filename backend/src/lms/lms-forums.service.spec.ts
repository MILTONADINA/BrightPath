import { NotFoundException } from '@nestjs/common';
import { LEGACY_FORUM_POST_REPLACEMENTS, LmsForumsService } from './lms-forums.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LMS_FORUM_CAPABILITY } from '../common/capabilities/lms-forum.capabilities';
import { createDraftForum } from './lms-forum-create.helper';
import { listLmsForums } from './lms-forum-list.helper';
import { applyForumTransition } from './lms-forum-transition.helper';
import { readForumTopic } from './lms-forum-topic-read.helper';
import { applyEndorsement, refuseSafeguardingReveal } from './lms-forum-endorse.helper';
import {
  FORUM,
  NO_GRANTS,
  REPLY,
  S,
  TOPIC,
  doc,
  forumRow,
  prismaMock as forumPrismaMock,
  replyRow,
  teacher,
  topicRow,
} from './lms-forum-model-fixtures.spec-helper';

describe('LmsForumsService', () => {
  const STUDENT_ROWS = [{ role: 'student', organization_id: null }];

  describe('createPost (legacy write path, disabled by feature 68)', () => {
    it('refuses with OPERATION.NOT_PERMITTED before any read or write', () => {
      // No injected dependency: the refusal cannot read or write anything.
      expect(LmsForumsService.length).toBe(0);
      const service = new LmsForumsService();
      let err: unknown;
      try {
        service.createPost('u1', 'forum-1', { content: 'hi' } as any, STUDENT_ROWS);
      } catch (e) {
        err = e;
      }
      expect(err).toBeInstanceOf(DomainException);
      expect((err as DomainException).code).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
      expect((err as DomainException).getStatus()).toBe(403);
    });

    it('answers a real and a foreign forum id identically (no existence leak)', () => {
      const service = new LmsForumsService();
      const responseFor = (forumId: string) => {
        try {
          service.createPost('u1', forumId, { content: 'hi' } as any);
        } catch (e) {
          return JSON.stringify((e as DomainException).getResponse());
        }
        return 'no-refusal';
      };
      expect(responseFor('forum-real')).toBe(responseFor('forum-foreign'));
      expect(responseFor('forum-real')).not.toContain('hi');
    });

    it('names the replacing topic and reply operations', () => {
      expect(LEGACY_FORUM_POST_REPLACEMENTS).toEqual([
        'POST /lms/forums/:forumId/topics',
        'POST /lms/topics/:topicId/replies',
      ]);
    });
  });
});

describe('BPB-LMS-FORUM-MODEL D3 server primitives', () => {
  const codeOf = (e: unknown) => (e as DomainException).code;

  it('BP-BLUEPRINT-0650-AC-001: Create a forum and immediately read it without publication', async () => {
    const prisma = forumPrismaMock() as any;
    prisma.classes = { findFirst: jest.fn().mockResolvedValue({ organization_id: S }) };
    prisma.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([forumRow({ lifecycle_state: 'draft', lifecycle_version: 1, created_by: teacher.actorId })])
      .mockResolvedValueOnce([]);
    const created = await createDraftForum(prisma, teacher, {
      title: 'Class 7A',
      class_id: 'c7a',
      intent_id: 'intent-d3-0650',
    });
    expect(created.lifecycle_state).toBe('draft');
    const participant = { ...teacher, actorId: '13131313-1313-4313-8313-131313131313' };
    const listed = await listLmsForums(prisma, NO_GRANTS, participant, {});
    expect(listed.items).toEqual([]);
    prisma.$queryRaw.mockResolvedValueOnce([forumRow({ lifecycle_state: 'draft', created_by: teacher.actorId })]);
    const denied = await applyForumTransition(prisma, NO_GRANTS, teacher, 'publish', FORUM, {
      base_version: 1,
      reason: 'go',
      intent_id: 'intent-d3-0650b',
    }).catch((e) => e);
    expect(codeOf(denied)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    for (const anchors of [{}, { class_id: 'a', course_offering_id: 'b' }]) {
      const bad = await createDraftForum(prisma, teacher, {
        title: 'x',
        intent_id: 'intent-d3-0650c',
        ...anchors,
      }).catch((e) => e);
      expect(codeOf(bad)).toBe(ErrorCode.FORUM_ANCHOR_INVALID);
    }
    prisma.classes.findFirst.mockResolvedValueOnce({ organization_id: 'other-school' });
    await expect(
      createDraftForum(prisma, teacher, { title: 'x', class_id: 'cx', intent_id: 'intent-d3-0650d' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BP-BLUEPRINT-0651-AC-001: Spoof a topic author audience or use a view count to grant access', async () => {
    const prisma = forumPrismaMock() as any;
    const outsider = {
      ...teacher,
      roleScope: { tenantWide: false, organizationIds: ['other-school'] },
      roleRows: [{ role: 'teacher', organization_id: 'other-school' }],
    };
    prisma.lms_topics.findFirst.mockResolvedValueOnce(null);
    await expect(readForumTopic(prisma, NO_GRANTS, outsider, TOPIC, {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
    prisma.lms_topics.findFirst.mockResolvedValueOnce(topicRow());
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_topic_versions.findFirst.mockResolvedValue({
      title: 't',
      body: doc('<script>x()</script>'),
      author_id: teacher.actorId,
    });
    prisma.lms_topic_counters.findFirst.mockResolvedValue({ view_count: 5_000_000, reply_count: 0 });
    const out = await readForumTopic(prisma, NO_GRANTS, teacher, TOPIC, {});
    expect(out.body_html).not.toContain('<script');
    expect(out.counters.views).toBe(1_000_000);
    expect(out.capabilities).toEqual({ can_pin: false, can_lock: false, can_endorse: false });
  });

  it('BP-BLUEPRINT-0652-AC-001: Use a teacher title to endorse an answer or reveal a safeguarding report', async () => {
    const prisma = forumPrismaMock() as any;
    prisma.lms_replies.findFirst.mockResolvedValue(replyRow());
    prisma.lms_topics.findFirst.mockResolvedValue({ forum_id: FORUM, moderation_state: 'visible' });
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    const endorse = await applyEndorsement(prisma, NO_GRANTS, teacher, 'endorse', REPLY, {
      reply_version: 1,
      base_version: 1,
      reason: 'good',
      intent_id: 'intent-d3-0652',
    }).catch((e) => e);
    expect(codeOf(endorse)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(prisma.lms_replies.updateMany).not.toHaveBeenCalled();
    expect(() => refuseSafeguardingReveal(NO_GRANTS, ['teacher'])).toThrow(DomainException);
    expect(LMS_FORUM_CAPABILITY.SAFEGUARDING_READ).not.toBe(LMS_FORUM_CAPABILITY.REPLY_ENDORSE);
  });
});
