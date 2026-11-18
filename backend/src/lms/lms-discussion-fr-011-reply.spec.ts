import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import { LmsDiscussionReplyService } from './lms-discussion-reply.service';
import {
  MemoryDb,
  MemoryPort,
  OTHER_SCHOOL,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-011 / US-67.2 reply (BP-BLUEPRINT-0661-REPLY-AC-001, FRESH022-AC-001)', () => {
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

  it('FR-011 a retried reply yields exactly one contribution and one receipt', async () => {
    const body = { intent_id: uuid(), body: 'my answer' };
    const first = await service.reply(actorOf(learner), topic, body);
    expect(await service.reply(actorOf(learner), topic, body)).toEqual(first);
    expect(first).toMatchObject({
      operation: 'reply',
      object_kind: 'contribution',
      result_version: 1,
    });
    expect(
      [...port.posts.values()].filter((p) => p.parentId === topic),
    ).toHaveLength(1);
    expect(db.count('lms_discussion_transitions')).toBe(1);
  });

  it('FR-011 a parent in another thread or school is denied before anything is written', async () => {
    const otherTopic = port.seed(moderator);
    const foreignParent = port.seed(peer, otherTopic);
    const otherSchoolParent = port.seed(peer, null, OTHER_SCHOOL);
    expect(
      await codeOf(
        service.reply(actorOf(learner), topic, {
          intent_id: uuid(),
          parent_id: foreignParent,
          body: 'x',
        }),
      ),
    ).toBe('LMS.DISCUSSION.PARENT_INVALID');
    expect(
      await codeOf(
        service.reply(actorOf(learner), topic, {
          intent_id: uuid(),
          parent_id: otherSchoolParent,
          body: 'x',
        }),
      ),
    ).toBe('LMS.DISCUSSION.PARENT_INVALID');
    expect(db.count('lms_discussion_transitions')).toBe(0);
  });

  it('FR-011 a revoked participant can neither reply nor read the thread', async () => {
    port.audience.delete(learner);
    expect(
      await codeOf(
        service.reply(actorOf(learner), topic, {
          intent_id: uuid(),
          body: 'x',
        }),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    const reader = new LmsDiscussionReadService(
      db.engine(),
      new LmsDiscussionCapabilityService(),
      port,
    );
    expect(await codeOf(reader.thread(actorOf(learner), topic, {}))).toBe(
      'LMS.DISCUSSION.AUDIENCE_DENIED',
    );
  });

  it('FR-011 FRESH022 a reply to a parent reply is created; quarantining the parent withholds the subtree and blocks new replies', async () => {
    const p1 = await service.reply(actorOf(peer), topic, {
      intent_id: uuid(),
      body: 'P1',
    });
    const mine = await service.reply(actorOf(learner), topic, {
      intent_id: uuid(),
      parent_id: p1.object_id,
      body: 'reply to P1',
    });
    await new LmsDiscussionModerationService(db.engine(), port).quarantine(
      actorOf(moderator),
      p1.object_id,
      {
        intent_id: uuid(),
        base_version: 1,
        reason: 'abuse',
      },
    );
    const items = (
      await new LmsDiscussionReadService(
        db.engine(),
        new LmsDiscussionCapabilityService(),
        port,
      ).thread(actorOf(learner), topic, {})
    ).items;
    expect(items.find((i) => i.id === p1.object_id)).toMatchObject({
      state: 'quarantined',
      body: null,
    });
    expect(items.find((i) => i.id === mine.object_id)).toMatchObject({
      state: 'withheld',
      body: null,
    });
    expect(
      await codeOf(
        service.reply(actorOf(learner), topic, {
          intent_id: uuid(),
          parent_id: p1.object_id,
          body: 'x',
        }),
      ),
    ).toBe('LMS.DISCUSSION.PARENT_INVALID');
    expect(
      db.count('lms_discussion_transitions', { operation: 'quarantine' }),
    ).toBe(1);
  });

  it('FR-011 hostile rich text is rejected with 400 and never stored', async () => {
    for (const body of [
      '<script>alert(1)</script>',
      'a <img src=x onerror=alert(1)>',
      'see javascript:alert(1)',
      'data:text/html,hi',
    ]) {
      expect(
        await codeOf(
          service.reply(actorOf(learner), topic, { intent_id: uuid(), body }),
        ),
      ).toBe('LMS.DISCUSSION.CONTENT_REJECTED');
    }
    expect([...port.posts.values()]).toHaveLength(1);
  });

  it('FR-011 a reply to a draft topic is not found', async () => {
    db.tables.lms_discussion_transitions.push({
      id: uuid(),
      tenant_id: actorOf(learner).tenantId,
      organization_id: port.forumSchool,
      operation: 'draft',
      object_kind: 'topic',
      object_id: topic,
      state_changing: true,
      result_version: 1,
      created_at: new Date(),
    });
    expect(
      await codeOf(
        service.reply(actorOf(learner), topic, {
          intent_id: uuid(),
          body: 'x',
        }),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
  });
});
