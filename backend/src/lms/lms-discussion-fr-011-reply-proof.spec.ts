import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import { LmsDiscussionLockService } from './lms-discussion-lock.service';
import { LmsDiscussionReplyService } from './lms-discussion-reply.service';
import {
  MemoryDb,
  MemoryPort,
  OTHER_SCHOOL,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-011 proof', () => {
  const learner = uuid();
  const peer = uuid();
  const moderator = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let service: LmsDiscussionReplyService;
  let topic: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([learner, peer, moderator]);
    service = new LmsDiscussionReplyService(db.engine(), port);
    topic = port.seed(moderator);
  });

  it('BP-BLUEPRINT-0661-REPLY-001 FR-011: a reply to a parent reply is created idempotently with lineage, and locked, cross-topic, cross-school and revoked-audience replies deny without writing', async () => {
    const parent = await service.reply(actorOf(peer), topic, {
      intent_id: uuid(),
      body: 'parent',
    });
    const body = {
      intent_id: uuid(),
      parent_id: parent.object_id,
      body: 'nested',
    };
    const first = await service.reply(actorOf(learner), topic, body);
    expect(await service.reply(actorOf(learner), topic, body)).toEqual(first);
    expect(first).toMatchObject({ operation: 'reply', result_version: 1 });
    const stored = port.posts.get(first.object_id);
    expect(stored).toMatchObject({
      parentId: parent.object_id,
      topicId: topic,
    });
    expect(
      [...port.posts.values()].filter((p) => p.parentId === parent.object_id),
    ).toHaveLength(1);
    const writes = db.count('lms_discussion_transitions');
    const foreign = port.seed(peer, port.seed(moderator));
    const otherSchool = port.seed(peer, null, OTHER_SCHOOL);
    for (const parent_id of [foreign, otherSchool]) {
      expect(
        await codeOf(
          service.reply(actorOf(learner), topic, {
            intent_id: uuid(),
            parent_id,
            body: 'x',
          }),
        ),
      ).toBe('LMS.DISCUSSION.PARENT_INVALID');
    }
    port.audience.delete(peer);
    expect(
      await codeOf(
        service.reply(actorOf(peer), topic, {
          intent_id: uuid(),
          parent_id: parent.object_id,
          body: 'x',
        }),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    await new LmsDiscussionLockService(db.engine(), port).lock(
      actorOf(moderator),
      topic,
      { intent_id: uuid(), base_version: 1, reason: 'closed' },
    );
    expect(
      await codeOf(
        service.reply(actorOf(learner), topic, {
          intent_id: uuid(),
          parent_id: parent.object_id,
          body: 'late',
        }),
      ),
    ).toBe('LMS.DISCUSSION.THREAD_LOCKED');
    expect(db.count('lms_discussion_transitions')).toBe(writes + 1);
  });

  it('BP-BLUEPRINT-0661-FRESH022-AC-001 FR-011: revoked and foreign actors cannot read the reply, and quarantining the parent withholds the subtree, denies new replies and retains evidence', async () => {
    const reader = new LmsDiscussionReadService(
      db.engine(),
      new LmsDiscussionCapabilityService(),
      port,
    );
    const parent = await service.reply(actorOf(peer), topic, {
      intent_id: uuid(),
      body: 'parent',
    });
    const nested = await service.reply(actorOf(learner), topic, {
      intent_id: uuid(),
      parent_id: parent.object_id,
      body: 'nested',
    });
    const visible = (await reader.thread(actorOf(learner), topic, {})).items;
    expect(visible.find((i) => i.id === nested.object_id)).toMatchObject({
      body: 'nested',
    });
    const posts = port.posts.size;
    const writes = db.count('lms_discussion_transitions');
    // foreign references (other topic / other school) are denied and never read
    const foreign = port.seed(peer, port.seed(moderator));
    const otherSchool = port.seed(peer, null, OTHER_SCHOOL);
    for (const parent_id of [foreign, otherSchool]) {
      expect(
        await codeOf(
          service.reply(actorOf(learner), topic, {
            intent_id: uuid(),
            parent_id,
            body: 'x',
          }),
        ),
      ).toBe('LMS.DISCUSSION.PARENT_INVALID');
    }
    const foreignPosts = port.posts.size;
    expect(
      (await reader.thread(actorOf(learner), topic, {})).items.map((i) => i.id),
    ).not.toEqual(expect.arrayContaining([foreign, otherSchool]));
    // out-of-school actor and revoked audience member cannot read the thread
    expect(
      await codeOf(reader.thread(actorOf(learner, [OTHER_SCHOOL]), topic, {})),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    port.audience.delete(peer);
    expect(await codeOf(reader.thread(actorOf(peer), topic, {}))).toBe(
      'LMS.DISCUSSION.AUDIENCE_DENIED',
    );
    expect(
      await codeOf(
        service.reply(actorOf(peer), topic, {
          intent_id: uuid(),
          parent_id: parent.object_id,
          body: 'x',
        }),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    expect(port.posts.size).toBe(foreignPosts);
    expect(db.count('lms_discussion_transitions')).toBe(writes);
    expect(posts).toBe(3 + 0);
    // quarantine the parent through the real moderation service
    await new LmsDiscussionModerationService(db.engine(), port).quarantine(
      actorOf(moderator),
      parent.object_id,
      { intent_id: uuid(), base_version: 1, reason: 'abuse' },
    );
    const after = (await reader.thread(actorOf(learner), topic, {})).items;
    expect(after.find((i) => i.id === parent.object_id)).toMatchObject({
      state: 'quarantined',
      body: null,
    });
    expect(after.find((i) => i.id === nested.object_id)).toMatchObject({
      state: 'withheld',
      body: null,
    });
    const postsBefore = port.posts.size;
    const writesBefore = db.count('lms_discussion_transitions');
    expect(
      await codeOf(
        service.reply(actorOf(learner), topic, {
          intent_id: uuid(),
          parent_id: parent.object_id,
          body: 'x',
        }),
      ),
    ).toBe('LMS.DISCUSSION.PARENT_INVALID');
    expect(port.posts.size).toBe(postsBefore);
    expect(db.count('lms_discussion_transitions')).toBe(writesBefore);
    // evidence retained: the reply receipts and the quarantine record remain
    expect(db.count('lms_discussion_transitions', { operation: 'reply' })).toBe(
      2,
    );
    expect(
      db.count('lms_discussion_transitions', { operation: 'quarantine' }),
    ).toBe(1);
    expect(port.posts.get(nested.object_id)?.body).toBe('nested');
  });
});
