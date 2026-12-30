import { ForbiddenException } from '@nestjs/common';
import { LmsForumsService } from './lms-forums.service';
import { LmsForumsLegacyBridge } from './lms-forums-legacy-bridge.helper';
import { LmsDiscussionAppealService } from './lms-discussion-appeal.service';
import { LmsDiscussionBlockService } from './lms-discussion-block.service';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionCorrectService } from './lms-discussion-correct.service';
import { LmsDiscussionCurationService } from './lms-discussion-curation.service';
import { LmsDiscussionLockService } from './lms-discussion-lock.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionPublishService } from './lms-discussion-publish.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import { LmsDiscussionReplyService } from './lms-discussion-reply.service';
import { LmsDiscussionSafeguardingService } from './lms-discussion-safeguarding.service';
import {
  FORUM,
  MemoryDb,
  MemoryPort,
  OTHER_SCHOOL,
  SCHOOL,
  TENANT,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('LmsForumsService', () => {
  let service: LmsForumsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    courses: { findFirst: jest.Mock };
    course_offerings: { findFirst: jest.Mock };
    subjects: { findFirst: jest.Mock };
    classes: { findFirst: jest.Mock };
    $queryRaw: jest.Mock;
  };

  const D = new Date('2026-01-02T03:04:05.000Z');
  const SCHOOL_ROWS = [{ role: 'teacher', organization_id: 'school-1' }];
  const TENANT_WIDE_ROWS = [{ role: 'teacher', organization_id: null }];

  beforeEach(() => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      courses: { findFirst: jest.fn().mockResolvedValue({ id: 'course-1' }) },
      course_offerings: { findFirst: jest.fn() },
      subjects: { findFirst: jest.fn() },
      classes: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'class-1', organization_id: 'school-1' }),
      },
      $queryRaw: jest.fn(),
    };
    service = new LmsForumsService(prisma as any);
  });

  const tenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  const noTenant = () => prisma.profiles.findUnique.mockResolvedValue(null);

  /** Flatten the interpolated values of every tagged-template call. */
  const allValues = () =>
    prisma.$queryRaw.mock.calls.flatMap((c) => c.slice(1));
  const sqlOf = (i: number) =>
    (prisma.$queryRaw.mock.calls[i][0] as string[]).join(' ');

  describe('createForum', () => {
    const forumRow = {
      id: 'f1',
      tenant_id: 't1',
      course_id: null,
      subject_id: null,
      class_id: 'class-1',
      title: 'Week 1',
      description: null,
      created_by: 'u1',
      is_locked: false,
      created_at: D,
      updated_at: D,
    };

    it('returns null when the user has no tenant (never writes)', async () => {
      noTenant();
      const out = await service.createForum('u1', {
        title: 'X',
        class_id: 'class-1',
      });
      expect(out).toBeNull();
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('inserts predicated on tenant AND class school and maps ISO dates', async () => {
      tenant();
      prisma.$queryRaw.mockResolvedValueOnce([forumRow]);
      const out = await service.createForum(
        'u1',
        { title: 'Week 1', class_id: 'class-1' },
        SCHOOL_ROWS,
      );
      expect(out).toEqual({
        ...forumRow,
        created_at: '2026-01-02T03:04:05.000Z',
        updated_at: '2026-01-02T03:04:05.000Z',
      });
      const sql = sqlOf(0);
      expect(sql).toContain('INSERT INTO discussion_forums');
      expect(sql).toContain('FROM classes c');
      expect(sql).toContain('c.tenant_id =');
      expect(sql).toContain('c.organization_id =');
      expect(allValues()).toEqual(
        expect.arrayContaining(['t1', 'u1', 'class-1', 'school-1']),
      );
    });

    it('never takes a lock flag from the client: a new forum starts unlocked', async () => {
      tenant();
      prisma.$queryRaw.mockResolvedValueOnce([forumRow]);
      await service.createForum(
        'u1',
        { title: 'Week 1', class_id: 'class-1', is_locked: true } as never,
        SCHOOL_ROWS,
      );
      expect(allValues()).not.toContain(true);
      expect(sqlOf(0)).toContain('false');
    });

    it('rejects a course reference outside the caller tenant before insert', async () => {
      tenant();
      prisma.courses.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.createForum(
          'u1',
          { title: 'Foreign', class_id: 'class-1', course_id: 'course-x' },
          SCHOOL_ROWS,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('refuses a forum with no class school (a NULL school is never a wildcard)', async () => {
      tenant();
      expect(
        await codeOf(
          service.createForum(
            'u1',
            { title: 'Schoolless' } as never,
            TENANT_WIDE_ROWS,
          ),
        ),
      ).toBe('OPERATION.NOT_PERMITTED');
      prisma.classes.findFirst.mockResolvedValueOnce({
        id: 'class-1',
        organization_id: null,
      });
      expect(
        await codeOf(
          service.createForum(
            'u1',
            { title: 'Null school', class_id: 'class-1' },
            TENANT_WIDE_ROWS,
          ),
        ),
      ).toBe('OPERATION.NOT_PERMITTED');
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('writes nothing visible when the class left the school before the insert', async () => {
      tenant();
      prisma.$queryRaw.mockResolvedValueOnce([]);
      expect(
        await codeOf(
          service.createForum(
            'u1',
            { title: 'Raced', class_id: 'class-1' },
            SCHOOL_ROWS,
          ),
        ),
      ).toBe('LMS.DISCUSSION.NOT_FOUND');
    });
  });
});

describe('BPB-LMS-DISCUSSION-UNLOCKING D3 server primitives', () => {
  const author = uuid();
  const learner = uuid();
  const peer = uuid();
  const moderator = uuid();
  const bystander = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let replies: LmsDiscussionReplyService;
  let bridge: LmsForumsLegacyBridge;
  let moderation: LmsDiscussionModerationService;
  let topic: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, learner, peer, moderator]);
    replies = new LmsDiscussionReplyService(db.engine(), port);
    bridge = new LmsForumsLegacyBridge(db.engine(), port, replies);
    moderation = new LmsDiscussionModerationService(db.engine(), port);
    topic = port.seed(moderator);
  });

  const legacyPost = (
    actorId: string,
    parentId: string,
    over: Record<string, unknown> = {},
  ) =>
    bridge.createPost(actorOf(actorId), FORUM, {
      content: 'legacy reply',
      parent_post_id: parentId,
      intent_id: uuid(),
      ...over,
    });
  const transition = <T extends Record<string, unknown>>(
    over: T = {} as T,
  ) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'reasoned decision',
    ...over,
  });
  const reader = () =>
    new LmsDiscussionReadService(
      db.engine(),
      new LmsDiscussionCapabilityService(),
      port,
    );

  it('BP-BLUEPRINT-0660-AC-001: Revoke a course participant between topic draft and publication', async () => {
    const topics = new LmsDiscussionPublishService(db.engine(), port);
    const draft = await topics.draftTopic(actorOf(author), FORUM, {
      intent_id: uuid(),
      body: 'Week 3 question',
    });
    expect(await codeOf(legacyPost(learner, draft.object_id))).toBe(
      'LMS.DISCUSSION.NOT_FOUND',
    );
    port.audience.delete(author);
    expect(
      await codeOf(
        topics.publish(actorOf(moderator), draft.object_id, {
          intent_id: uuid(),
          base_version: 1,
        }),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    expect(
      db.count('lms_discussion_transitions', { operation: 'publish' }),
    ).toBe(0);
    expect(port.posts.has(draft.object_id)).toBe(true);
  });

  it('BP-BLUEPRINT-0661-AC-001: Hide a reported reply in the browser while the direct API remains accessible', async () => {
    const reply = port.seed(author, topic);
    await moderation.report(actorOf(peer), reply, transition());
    let items = (await reader().thread(actorOf(learner), topic, {})).items;
    expect(items.find((i) => i.id === reply)).toMatchObject({
      state: 'visible',
    });
    await moderation.quarantine(actorOf(moderator), reply, transition());
    items = (await reader().thread(actorOf(learner), topic, {})).items;
    expect(items.find((i) => i.id === reply)).toMatchObject({
      state: 'quarantined',
      body: null,
    });
    expect(await codeOf(legacyPost(learner, reply))).toBe(
      'LMS.DISCUSSION.PARENT_INVALID',
    );
  });

  it('BP-BLUEPRINT-0661-APPEAL-AC-001: An authorized appeal succeeds and a stale or unauthorized appeal is denied', async () => {
    const reply = port.seed(author, topic);
    const q = await moderation.quarantine(
      actorOf(moderator),
      reply,
      transition(),
    );
    db.tables.lms_discussion_policy_versions.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      appeal_window_days: 14,
      quarantine_hides_descendants: null,
      signed_at: new Date(),
      signed_by: uuid(),
    });
    const appeals = new LmsDiscussionAppealService(db.engine(), port);
    expect(
      await codeOf(
        appeals.appeal(actorOf(author), q.transition_id, transition()),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(
      await codeOf(
        appeals.appeal(
          actorOf(peer),
          q.transition_id,
          transition({ base_version: 2 }),
        ),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    await expect(
      appeals.appeal(
        actorOf(author),
        q.transition_id,
        transition({ base_version: 2 }),
      ),
    ).resolves.toMatchObject({ operation: 'appeal', object_id: reply });
  });

  it('BP-BLUEPRINT-0661-BLOCK-AC-001: An authorized block succeeds and a stale or unauthorized block is denied', async () => {
    const blocks = new LmsDiscussionBlockService(db.engine(), port);
    expect(
      await codeOf(
        blocks.block(
          actorOf(moderator),
          learner,
          transition({ topic_id: topic, base_version: 3 }),
        ),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    await expect(
      blocks.block(
        actorOf(moderator),
        learner,
        transition({ topic_id: topic }),
      ),
    ).resolves.toMatchObject({ operation: 'block', object_id: learner });
    expect(await codeOf(legacyPost(learner, topic))).toBe(
      'LMS.DISCUSSION.PARTICIPANT_BLOCKED',
    );
    await expect(legacyPost(peer, topic)).resolves.toMatchObject({
      operation: 'reply',
    });
  });

  it('BP-BLUEPRINT-0661-CORRECT-AC-001: An authorized correction succeeds and a stale or unauthorized correction is denied', async () => {
    const posted = await legacyPost(author, topic);
    const corrections = new LmsDiscussionCorrectService(db.engine(), port);
    const dto = (over: Record<string, unknown> = {}) =>
      transition({ body: 'fixed text', ...over });
    expect(
      await codeOf(corrections.correct(actorOf(peer), posted.object_id, dto())),
    ).toBe('LMS.DISCUSSION.NOT_AUTHOR');
    expect(
      await codeOf(
        corrections.correct(
          actorOf(author),
          posted.object_id,
          dto({ base_version: 2 }),
        ),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    await expect(
      corrections.correct(actorOf(author), posted.object_id, dto()),
    ).resolves.toMatchObject({ operation: 'correct', result_version: 2 });
    expect(port.posts.get(posted.object_id)?.body).toBe('legacy reply');
  });

  it('BP-BLUEPRINT-0661-ENDORSE-AC-001: Endorse the correct answer version under current teaching authority', async () => {
    const answer = port.seed(author, topic);
    const curation = new LmsDiscussionCurationService(db.engine(), port);
    const capability = {
      has: jest.fn().mockResolvedValue(true),
      organizationsWith: jest.fn(),
    };
    const read = new LmsDiscussionReadService(
      db.engine(),
      capability as unknown as LmsDiscussionCapabilityService,
      port,
    );
    expect(
      await codeOf(curation.endorse(actorOf(author), answer, transition())),
    ).toBe('LMS.MODERATION.SEPARATION_OF_DUTIES');
    await curation.endorse(actorOf(moderator), answer, transition());
    const view = async () =>
      (await read.thread(actorOf(learner), topic, {})).items.find(
        (i) => i.id === answer,
      );
    expect(await view()).toMatchObject({ endorsed_version: 1 });
    capability.has.mockResolvedValue(false);
    expect(await view()).toMatchObject({ endorsed_version: null });
  });

  it('BP-BLUEPRINT-0661-ESCALATE-AC-001: An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied', async () => {
    const reply = port.seed(author, topic);
    const safeguarding = new LmsDiscussionSafeguardingService(
      db.engine(),
      port,
    );
    const dto = (over: Record<string, unknown> = {}) =>
      transition({ safeguarding_note: 'disclosure detail', ...over });
    expect(
      await codeOf(
        safeguarding.escalate(
          actorOf(moderator),
          reply,
          dto({ base_version: 2 }),
        ),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    const result = await safeguarding.escalate(
      actorOf(moderator),
      reply,
      dto(),
    );
    expect(Object.keys(result).sort()).toEqual(['case_id', 'transition_id']);
    expect(JSON.stringify(db.tables.lms_discussion_transitions)).not.toContain(
      'disclosure detail',
    );
    port.audience.delete(peer);
    expect(
      await codeOf(safeguarding.escalate(actorOf(peer), reply, dto())),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
  });

  it('BP-BLUEPRINT-0661-LOCK-AC-001: Lock a thread and race a reply', async () => {
    const locks = new LmsDiscussionLockService(db.engine(), port);
    const before = await legacyPost(learner, topic);
    await locks.lock(actorOf(moderator), topic, transition());
    expect(await codeOf(legacyPost(learner, topic))).toBe(
      'LMS.DISCUSSION.THREAD_LOCKED',
    );
    expect(await codeOf(legacyPost(learner, before.object_id))).toBe(
      'LMS.DISCUSSION.THREAD_LOCKED',
    );
    expect(port.posts.has(before.object_id)).toBe(true);
    await locks.reopen(
      actorOf(moderator),
      topic,
      transition({ base_version: 2 }),
    );
    await expect(legacyPost(learner, topic)).resolves.toMatchObject({
      operation: 'reply',
    });
    port.posts.get(topic)!.forumLocked = true;
    expect(await codeOf(legacyPost(learner, topic))).toBe(
      'LMS.DISCUSSION.THREAD_LOCKED',
    );
  });

  it('BP-BLUEPRINT-0661-PIN-AC-001: Pin an eligible contribution then change its audience or quarantine it', async () => {
    const reply = port.seed(author, topic);
    const curation = new LmsDiscussionCurationService(db.engine(), port);
    await curation.pin(actorOf(moderator), reply, transition());
    const view = async () =>
      (await reader().thread(actorOf(learner), topic, {})).items.find(
        (i) => i.id === reply,
      );
    expect(await view()).toMatchObject({ pinned: true, body: 'text' });
    await moderation.quarantine(
      actorOf(moderator),
      reply,
      transition({ base_version: 2 }),
    );
    expect(await view()).toMatchObject({ pinned: false, body: null });
    port.audience.delete(learner);
    expect(await codeOf(reader().thread(actorOf(learner), topic, {}))).toBe(
      'LMS.DISCUSSION.AUDIENCE_DENIED',
    );
  });

  it('BP-BLUEPRINT-0661-QUARANTINE-AC-001: An authorized quarantine succeeds and a stale or unauthorized quarantine is denied', async () => {
    const reply = port.seed(author, topic);
    expect(
      await codeOf(moderation.quarantine(actorOf(author), reply, transition())),
    ).toBe('LMS.MODERATION.SEPARATION_OF_DUTIES');
    expect(
      await codeOf(
        moderation.quarantine(
          actorOf(moderator),
          reply,
          transition({ base_version: 2 }),
        ),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    await expect(
      moderation.quarantine(actorOf(moderator), reply, transition()),
    ).resolves.toMatchObject({ operation: 'quarantine', result_version: 2 });
    expect(db.count('lms_discussion_transitions')).toBe(1);
  });

  it('BP-BLUEPRINT-0661-REPLY-AC-001: Create one attributable reply under current thread policy', async () => {
    const body = {
      content: 'my answer',
      parent_post_id: topic,
      intent_id: uuid(),
    };
    const first = await bridge.createPost(actorOf(learner), FORUM, body);
    expect(await bridge.createPost(actorOf(learner), FORUM, body)).toEqual(
      first,
    );
    expect(first).toMatchObject({
      operation: 'reply',
      object_kind: 'contribution',
    });
    const created = port.posts.get(first.object_id);
    expect(created).toMatchObject({ authorId: learner, parentId: topic });
    expect(db.count('lms_discussion_transitions')).toBe(1);

    for (const refused of [
      { content: 'x', intent_id: uuid() },
      { content: 'x', parent_post_id: topic },
      {
        content: 'x',
        parent_post_id: topic,
        intent_id: uuid(),
        attachments: { a: 1 },
      },
    ]) {
      expect(
        await codeOf(bridge.createPost(actorOf(learner), FORUM, refused)),
      ).toBe('OPERATION.NOT_PERMITTED');
    }
    const elsewhere = port.seed(peer);
    port.posts.get(elsewhere)!.forumId = uuid();
    expect(await codeOf(legacyPost(learner, elsewhere))).toBe(
      'LMS.DISCUSSION.PARENT_INVALID',
    );
    const otherSchool = port.seed(peer, null, OTHER_SCHOOL);
    expect(await codeOf(legacyPost(learner, otherSchool))).toBe(
      'LMS.DISCUSSION.NOT_FOUND',
    );
    port.audience.delete(learner);
    expect(await codeOf(legacyPost(learner, topic))).toBe(
      'LMS.DISCUSSION.AUDIENCE_DENIED',
    );
    expect(db.count('lms_discussion_transitions')).toBe(1);
  });

  it('BP-BLUEPRINT-0661-FRESH022-AC-001: Reply to an authorized parent reply and quarantine the parent', async () => {
    const p1 = await legacyPost(peer, topic);
    const mine = await legacyPost(learner, p1.object_id);
    expect(port.posts.get(mine.object_id)).toMatchObject({
      parentId: p1.object_id,
      topicId: topic,
    });
    await moderation.quarantine(actorOf(moderator), p1.object_id, transition());
    const items = (await reader().thread(actorOf(learner), topic, {})).items;
    expect(items.find((i) => i.id === p1.object_id)).toMatchObject({
      state: 'quarantined',
      body: null,
    });
    expect(items.find((i) => i.id === mine.object_id)).toMatchObject({
      state: 'withheld',
      body: null,
    });
    expect(await codeOf(legacyPost(learner, p1.object_id))).toBe(
      'LMS.DISCUSSION.PARENT_INVALID',
    );
    expect(port.posts.has(mine.object_id)).toBe(true);
  });

  it('BP-BLUEPRINT-0661-REPORT-AC-001: An authorized report succeeds and a stale or unauthorized report is denied', async () => {
    const reply = port.seed(author, topic);
    const body = transition();
    const first = await moderation.report(actorOf(peer), reply, body);
    expect(await moderation.report(actorOf(peer), reply, body)).toEqual(first);
    expect(first).toMatchObject({ operation: 'report', base_version: 1 });
    expect(db.tables.lms_discussion_transitions[0]).toMatchObject({
      state_changing: false,
      actor_id: peer,
    });
    expect(port.audience.has(bystander)).toBe(false);
    expect(
      await codeOf(moderation.report(actorOf(bystander), reply, transition())),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    expect(db.count('lms_discussion_transitions')).toBe(1);
  });
});
