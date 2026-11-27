import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import {
  MemoryDb,
  MemoryPort,
  OTHER_SCHOOL,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-012 report (BP-BLUEPRINT-0661-REPORT-AC-001)', () => {
  const author = uuid();
  const reporter = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let service: LmsDiscussionModerationService;
  let reply: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, reporter]);
    service = new LmsDiscussionModerationService(db.engine(), port);
    const topic = port.seed(author);
    reply = port.seed(author, topic);
  });

  const dto = (over: Record<string, unknown> = {}) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'abusive language',
    ...over,
  });

  it('FR-012 records one report with actor, reason and base version; the identical repeat returns it', async () => {
    const body = dto();
    const first = await service.report(actorOf(reporter), reply, body);
    const again = await service.report(actorOf(reporter), reply, body);
    expect(again).toEqual(first);
    expect(first).toMatchObject({
      operation: 'report',
      base_version: 1,
      result_version: 1,
    });
    const rows = db.tables.lms_discussion_transitions;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      actor_id: reporter,
      reason: 'abusive language',
      state_changing: false,
    });
  });

  it('FR-012 a second report by the same actor on the same version returns the existing transition', async () => {
    const first = await service.report(actorOf(reporter), reply, dto());
    const second = await service.report(actorOf(reporter), reply, dto());
    expect(second.transition_id).toBe(first.transition_id);
    expect(db.count('lms_discussion_transitions')).toBe(1);
  });

  it('FR-012 a stale base version is denied with no state change', async () => {
    expect(
      await codeOf(
        service.report(actorOf(reporter), reply, dto({ base_version: 2 })),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(db.count('lms_discussion_transitions')).toBe(0);
  });

  it('FR-012 a reporter outside the current audience is denied', async () => {
    port.audience.delete(reporter);
    expect(await codeOf(service.report(actorOf(reporter), reply, dto()))).toBe(
      'LMS.DISCUSSION.AUDIENCE_DENIED',
    );
    expect(db.count('lms_discussion_transitions')).toBe(0);
  });

  it('FR-012 a contribution outside the capability school is not found', async () => {
    expect(
      await codeOf(
        service.report(actorOf(reporter, [OTHER_SCHOOL]), reply, dto()),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
  });

  it('FR-012 reusing an intent for a different request is refused', async () => {
    const body = dto();
    await service.report(actorOf(reporter), reply, body);
    expect(
      await codeOf(
        service.report(actorOf(reporter), reply, { ...body, reason: 'other' }),
      ),
    ).toBe('LMS.DISCUSSION.INTENT_CONFLICT');
  });
});
