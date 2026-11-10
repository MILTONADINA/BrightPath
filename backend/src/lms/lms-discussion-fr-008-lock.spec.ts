import { LmsDiscussionLockService } from './lms-discussion-lock.service';
import { LmsDiscussionReplyService } from './lms-discussion-reply.service';
import {
  MemoryDb,
  MemoryPort,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-008 / US-67.4 lock and reopen (BP-BLUEPRINT-0661-LOCK-AC-001)', () => {
  const learner = uuid();
  const moderator = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let curation: LmsDiscussionLockService;
  let replies: LmsDiscussionReplyService;
  let topic: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([learner, moderator]);
    curation = new LmsDiscussionLockService(db.engine(), port);
    replies = new LmsDiscussionReplyService(db.engine(), port);
    topic = port.seed(moderator);
  });

  const dto = (over: Record<string, unknown> = {}) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'off-topic thread',
    ...over,
  });

  it('FR-008 no reply commits after the lock takes effect; history stays readable', async () => {
    const before = await replies.reply(actorOf(learner), topic, {
      intent_id: uuid(),
      body: 'first',
    });
    await curation.lock(actorOf(moderator), topic, dto());
    expect(
      await codeOf(
        replies.reply(actorOf(learner), topic, {
          intent_id: uuid(),
          body: 'late',
        }),
      ),
    ).toBe('LMS.DISCUSSION.THREAD_LOCKED');
    expect(port.posts.has(before.object_id)).toBe(true);
    expect(
      [...port.posts.values()].filter((p) => p.topicId === topic),
    ).toHaveLength(2);
  });

  it('FR-008 reply and lock both take the thread-root row lock (race ordering)', async () => {
    await replies.reply(actorOf(learner), topic, {
      intent_id: uuid(),
      body: 'x',
    });
    await curation.lock(actorOf(moderator), topic, dto());
    expect(port.threadLocks).toEqual([topic, topic]);
  });

  it('FR-008 SC-002 in 1,000 generated interleavings no reply commits after the lock', async () => {
    let seed = 7;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    for (let i = 0; i < 1000; i++) {
      const fresh = new MemoryDb();
      const p = new MemoryPort();
      p.audience = new Set([learner, moderator]);
      const t = p.seed(moderator);
      const c = new LmsDiscussionLockService(fresh.engine(), p);
      const r = new LmsDiscussionReplyService(fresh.engine(), p);
      const lockAt = Math.floor(rand() * 4);
      let locked = false;
      for (let step = 0; step < 4; step++) {
        if (step === lockAt) {
          await c.lock(actorOf(moderator), t, dto());
          locked = true;
        }
        const outcome = await codeOf(
          r.reply(actorOf(learner), t, { intent_id: uuid(), body: 'r' }),
        );
        expect(outcome).toBe(
          locked ? 'LMS.DISCUSSION.THREAD_LOCKED' : 'RESOLVED',
        );
      }
    }
  });

  it('FR-008 reopening is a separate transition; locking twice or a reply-level lock is refused', async () => {
    await curation.lock(actorOf(moderator), topic, dto());
    expect(
      await codeOf(
        curation.lock(actorOf(moderator), topic, dto({ base_version: 2 })),
      ),
    ).toBe('LMS.MODERATION.INVALID_TARGET');
    const reopened = await curation.reopen(
      actorOf(moderator),
      topic,
      dto({ base_version: 2 }),
    );
    expect(reopened).toMatchObject({ operation: 'unlock', result_version: 3 });
    await replies.reply(actorOf(learner), topic, {
      intent_id: uuid(),
      body: 'after reopen',
    });
    const reply = [...port.posts.values()].find((p) => p.parentId === topic)!;
    expect(
      await codeOf(curation.lock(actorOf(moderator), reply.id, dto())),
    ).toBe('LMS.MODERATION.INVALID_TARGET');
  });

  it('FR-008 a moderator outside the current audience cannot lock', async () => {
    port.audience.delete(moderator);
    expect(await codeOf(curation.lock(actorOf(moderator), topic, dto()))).toBe(
      'LMS.DISCUSSION.AUDIENCE_DENIED',
    );
  });
});
