import { LmsDiscussionBlockService } from './lms-discussion-block.service';
import { LmsDiscussionReplyService } from './lms-discussion-reply.service';
import {
  MemoryDb,
  MemoryPort,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-004 block (BP-BLUEPRINT-0661-BLOCK-AC-001)', () => {
  const learner = uuid();
  const moderator = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let service: LmsDiscussionBlockService;
  let topic: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([learner, moderator]);
    service = new LmsDiscussionBlockService(db.engine(), port);
    topic = port.seed(moderator);
  });

  const dto = (over: Record<string, unknown> = {}) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'repeated abuse',
    topic_id: topic,
    ...over,
  });

  it('FR-004 records one block on the participant interaction; the repeat returns it', async () => {
    const body = dto();
    const first = await service.block(actorOf(moderator), learner, body);
    expect(await service.block(actorOf(moderator), learner, body)).toEqual(
      first,
    );
    expect(first).toMatchObject({
      operation: 'block',
      object_kind: 'participant',
      object_id: learner,
      result_version: 2,
    });
  });

  it('FR-004 the blocked participant can no longer reply in that thread', async () => {
    await service.block(actorOf(moderator), learner, dto());
    const replies = new LmsDiscussionReplyService(db.engine(), port);
    expect(
      await codeOf(
        replies.reply(actorOf(learner), topic, {
          intent_id: uuid(),
          body: 'hello',
        }),
      ),
    ).toBe('LMS.DISCUSSION.PARTICIPANT_BLOCKED');
  });

  it('FR-004 a stale version, a self-block or a target outside the audience is denied with no state change', async () => {
    expect(
      await codeOf(
        service.block(actorOf(moderator), learner, dto({ base_version: 3 })),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(
      await codeOf(service.block(actorOf(moderator), moderator, dto())),
    ).toBe('LMS.MODERATION.INVALID_TARGET');
    expect(await codeOf(service.block(actorOf(moderator), uuid(), dto()))).toBe(
      'LMS.DISCUSSION.NOT_FOUND',
    );
    expect(db.count('lms_discussion_transitions')).toBe(0);
  });

  it('FR-004 a block must name a thread root, not a reply', async () => {
    const reply = port.seed(learner, topic);
    expect(
      await codeOf(
        service.block(actorOf(moderator), learner, dto({ topic_id: reply })),
      ),
    ).toBe('LMS.MODERATION.INVALID_TARGET');
  });
});
