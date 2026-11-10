import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionCurationService } from './lms-discussion-curation.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import {
  MemoryDb,
  MemoryPort,
  OTHER_SCHOOL,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-009 / US-67.4 pin (BP-BLUEPRINT-0661-PIN-AC-001)', () => {
  const author = uuid();
  const curator = uuid();
  const moderator = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let curation: LmsDiscussionCurationService;
  let topic: string;
  let reply: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, curator, moderator]);
    curation = new LmsDiscussionCurationService(db.engine(), port);
    topic = port.seed(curator);
    reply = port.seed(author, topic);
  });

  const dto = (over: Record<string, unknown> = {}) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'model answer',
    ...over,
  });
  const read = () =>
    new LmsDiscussionReadService(
      db.engine(),
      new LmsDiscussionCapabilityService(),
      port,
    ).thread(actorOf(author), topic, {});

  it('FR-009 a retried pin keeps exactly one pin transition', async () => {
    const body = dto();
    const first = await curation.pin(actorOf(curator), reply, body);
    expect(await curation.pin(actorOf(curator), reply, body)).toEqual(first);
    expect(db.count('lms_discussion_transitions', { operation: 'pin' })).toBe(
      1,
    );
    expect((await read()).items.find((i) => i.id === reply)).toMatchObject({
      pinned: true,
      body: 'text',
    });
  });

  it('FR-009 a pinned contribution that is later quarantined discloses no bytes', async () => {
    await curation.pin(actorOf(curator), reply, dto());
    const moderation = new LmsDiscussionModerationService(db.engine(), port);
    await moderation.quarantine(actorOf(moderator), reply, {
      intent_id: uuid(),
      base_version: 2,
      reason: 'abuse',
    });
    expect((await read()).items.find((i) => i.id === reply)).toMatchObject({
      pinned: false,
      body: null,
      state: 'quarantined',
    });
  });

  it('FR-009 a wrong curator, wrong school, stale version or quarantined target is denied', async () => {
    port.audience.delete(curator);
    expect(await codeOf(curation.pin(actorOf(curator), reply, dto()))).toBe(
      'LMS.DISCUSSION.AUDIENCE_DENIED',
    );
    port.audience.add(curator);
    expect(
      await codeOf(
        curation.pin(actorOf(curator, [OTHER_SCHOOL]), reply, dto()),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    expect(
      await codeOf(
        curation.pin(actorOf(curator), reply, dto({ base_version: 4 })),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(db.count('lms_discussion_transitions')).toBe(0);
  });
});
