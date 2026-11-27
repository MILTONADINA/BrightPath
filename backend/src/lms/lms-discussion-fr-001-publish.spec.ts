import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionPublishService } from './lms-discussion-publish.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import {
  FORUM,
  MemoryDb,
  MemoryPort,
  OTHER_SCHOOL,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-001 / US-67.1 publish to the current audience (BP-BLUEPRINT-0660-AC-001)', () => {
  const author = uuid();
  const publisher = uuid();
  const learnerL = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let service: LmsDiscussionPublishService;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, publisher, learnerL]);
    service = new LmsDiscussionPublishService(db.engine(), port);
  });

  const draft = () =>
    service.draftTopic(actorOf(author), FORUM, {
      intent_id: uuid(),
      body: 'Week 3 question',
    });

  it('FR-001 a draft is invisible to readers until published', async () => {
    const d = await draft();
    const reader = new LmsDiscussionReadService(
      db.engine(),
      new LmsDiscussionCapabilityService(),
      port,
    );
    expect(
      await codeOf(reader.thread(actorOf(learnerL), d.object_id, {})),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    await service.publish(actorOf(publisher), d.object_id, {
      intent_id: uuid(),
      base_version: 1,
    });
    expect(
      (await reader.thread(actorOf(author), d.object_id, {})).items,
    ).toHaveLength(1);
  });

  it('US-67.1 a revoked author makes publication deny; the draft and its history are retained', async () => {
    const d = await draft();
    port.audience.delete(author);
    expect(
      await codeOf(
        service.publish(actorOf(publisher), d.object_id, {
          intent_id: uuid(),
          base_version: 1,
        }),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    expect(port.posts.has(d.object_id)).toBe(true);
    expect(db.count('lms_discussion_transitions', { operation: 'draft' })).toBe(
      1,
    );
    expect(
      db.count('lms_discussion_transitions', { operation: 'publish' }),
    ).toBe(0);
  });

  it('US-67.1 the audience snapshot is derived at publication and excludes a learner removed after the draft', async () => {
    const d = await draft();
    port.audience.delete(learnerL);
    await service.publish(actorOf(publisher), d.object_id, {
      intent_id: uuid(),
      base_version: 1,
    });
    const row = db.tables.lms_discussion_transitions.find(
      (r) => r.operation === 'publish',
    )!;
    expect((row.outcome as { audience_count: number }).audience_count).toBe(2);
    const reader = new LmsDiscussionReadService(
      db.engine(),
      new LmsDiscussionCapabilityService(),
      port,
    );
    expect(
      await codeOf(reader.thread(actorOf(learnerL), d.object_id, {})),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
  });

  it('FR-001 publication is idempotent and refuses a stale base or a non-draft', async () => {
    const d = await draft();
    const body = { intent_id: uuid(), base_version: 1 };
    const first = await service.publish(actorOf(publisher), d.object_id, body);
    expect(
      await service.publish(actorOf(publisher), d.object_id, body),
    ).toEqual(first);
    expect(
      await codeOf(
        service.publish(actorOf(publisher), d.object_id, {
          intent_id: uuid(),
          base_version: 2,
        }),
      ),
    ).toBe('LMS.DISCUSSION.TOPIC_NOT_DRAFT');
  });

  it('FR-001 a forum outside the capability school or a drafter outside the audience is refused', async () => {
    expect(
      await codeOf(
        service.draftTopic(actorOf(author, [OTHER_SCHOOL]), FORUM, {
          intent_id: uuid(),
          body: 'x',
        }),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    port.audience.delete(author);
    expect(await codeOf(draft())).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    expect(port.posts.size).toBe(0);
  });
});
