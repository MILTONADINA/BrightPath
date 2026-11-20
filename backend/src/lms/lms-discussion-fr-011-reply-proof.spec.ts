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

  it('BP-BLUEPRINT-0661-REPLY-001 BP-BLUEPRINT-0661-FRESH022-AC-001 FR-011: a reply to a parent reply is created idempotently with lineage, and locked, cross-topic, cross-school and revoked-audience replies deny without writing', async () => {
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
});
