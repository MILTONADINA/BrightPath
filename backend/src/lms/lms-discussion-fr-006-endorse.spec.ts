import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionCurationService } from './lms-discussion-curation.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import { LmsDiscussionCorrectService } from './lms-discussion-correct.service';
import {
  MemoryDb,
  MemoryPort,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-006 / US-67.4 endorse (BP-BLUEPRINT-0661-ENDORSE-AC-001)', () => {
  const author = uuid();
  const teacher = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let curation: LmsDiscussionCurationService;
  let capability: { has: jest.Mock; organizationsWith: jest.Mock };
  let topic: string;
  let answer: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, teacher]);
    curation = new LmsDiscussionCurationService(db.engine(), port);
    capability = {
      has: jest.fn().mockResolvedValue(true),
      organizationsWith: jest.fn(),
    };
    topic = port.seed(teacher);
    answer = port.seed(author, topic);
  });

  const dto = (over: Record<string, unknown> = {}) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'correct method',
    ...over,
  });
  const projection = async () =>
    (
      await new LmsDiscussionReadService(
        db.engine(),
        capability as unknown as LmsDiscussionCapabilityService,
        port,
      ).thread(actorOf(author), topic, {})
    ).items.find((i) => i.id === answer);

  it('FR-006 records the endorsement of exactly version 1 and projects it', async () => {
    const t = await curation.endorse(actorOf(teacher), answer, dto());
    expect(t).toMatchObject({
      operation: 'endorse',
      base_version: 1,
      result_version: 2,
    });
    expect(await projection()).toMatchObject({ endorsed_version: 1 });
  });

  it('FR-006 an author edit invalidates the projection and keeps the evidence', async () => {
    await curation.endorse(actorOf(teacher), answer, dto());
    await new LmsDiscussionCorrectService(db.engine(), port).correct(
      actorOf(author),
      answer,
      {
        intent_id: uuid(),
        base_version: 2,
        reason: 'edit',
        body: 'changed answer',
      },
    );
    expect(await projection()).toMatchObject({
      endorsed_version: null,
      body: 'changed answer',
    });
    expect(
      db.count('lms_discussion_transitions', { operation: 'endorse' }),
    ).toBe(1);
  });

  it('FR-006 loss of the endorser capability invalidates the projection', async () => {
    await curation.endorse(actorOf(teacher), answer, dto());
    capability.has.mockResolvedValue(false);
    expect(await projection()).toMatchObject({ endorsed_version: null });
  });

  it('FR-006 the author, a topic root or a stale version cannot be endorsed', async () => {
    expect(await codeOf(curation.endorse(actorOf(author), answer, dto()))).toBe(
      'LMS.MODERATION.SEPARATION_OF_DUTIES',
    );
    expect(await codeOf(curation.endorse(actorOf(teacher), topic, dto()))).toBe(
      'LMS.MODERATION.INVALID_TARGET',
    );
    expect(
      await codeOf(
        curation.endorse(actorOf(teacher), answer, dto({ base_version: 3 })),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(db.count('lms_discussion_transitions')).toBe(0);
  });
});
