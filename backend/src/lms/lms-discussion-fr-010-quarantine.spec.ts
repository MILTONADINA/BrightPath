import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import {
  MemoryDb,
  MemoryPort,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-010 quarantine (BP-BLUEPRINT-0661-QUARANTINE-AC-001)', () => {
  const author = uuid();
  const moderator = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let service: LmsDiscussionModerationService;
  let reply: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, moderator]);
    service = new LmsDiscussionModerationService(db.engine(), port);
    reply = port.seed(author, port.seed(author));
  });

  const dto = (over: Record<string, unknown> = {}) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'harassment',
    ...over,
  });

  it('FR-010 records one state-changing quarantine; the identical repeat returns it', async () => {
    const body = dto();
    const first = await service.quarantine(actorOf(moderator), reply, body);
    expect(await service.quarantine(actorOf(moderator), reply, body)).toEqual(
      first,
    );
    expect(first).toMatchObject({
      operation: 'quarantine',
      base_version: 1,
      result_version: 2,
    });
    expect(db.count('lms_discussion_transitions')).toBe(1);
  });

  it('FR-010 the author of the contribution cannot decide its quarantine', async () => {
    expect(
      await codeOf(service.quarantine(actorOf(author), reply, dto())),
    ).toBe('LMS.MODERATION.SEPARATION_OF_DUTIES');
  });

  it('FR-010 a stale version or an already quarantined contribution changes nothing', async () => {
    await service.quarantine(actorOf(moderator), reply, dto());
    expect(
      await codeOf(
        service.quarantine(actorOf(moderator), reply, dto({ base_version: 1 })),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(
      await codeOf(
        service.quarantine(actorOf(moderator), reply, dto({ base_version: 2 })),
      ),
    ).toBe('LMS.MODERATION.INVALID_TARGET');
    expect(db.count('lms_discussion_transitions')).toBe(1);
  });

  it('FR-010 a moderator outside the current audience is denied', async () => {
    port.audience.delete(moderator);
    expect(
      await codeOf(service.quarantine(actorOf(moderator), reply, dto())),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
  });
});
