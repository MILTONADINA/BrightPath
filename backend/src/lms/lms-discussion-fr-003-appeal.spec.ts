import { LmsDiscussionAppealService } from './lms-discussion-appeal.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import {
  MemoryDb,
  MemoryPort,
  SCHOOL,
  TENANT,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-003 appeal (BP-BLUEPRINT-0661-APPEAL-AC-001)', () => {
  const author = uuid();
  const moderator = uuid();
  const bystander = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let appeals: LmsDiscussionAppealService;
  let reply: string;
  let quarantineId: string;

  beforeEach(async () => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, moderator, bystander]);
    const moderation = new LmsDiscussionModerationService(db.engine(), port);
    appeals = new LmsDiscussionAppealService(db.engine(), port);
    reply = port.seed(author, port.seed(moderator));
    const q = await moderation.quarantine(actorOf(moderator), reply, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'abuse',
    });
    quarantineId = q.transition_id;
  });

  const signPolicy = (days: number | null) =>
    db.tables.lms_discussion_policy_versions.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      appeal_window_days: days,
      quarantine_hides_descendants: null,
      signed_at: new Date(),
      signed_by: uuid(),
    });
  const dto = (over: Record<string, unknown> = {}) => ({
    intent_id: uuid(),
    base_version: 2,
    reason: 'context was missing',
    ...over,
  });

  it('FR-003 without a signed appeal window the appeal is refused, never defaulted (LB-07)', async () => {
    expect(
      await codeOf(appeals.appeal(actorOf(author), quarantineId, dto())),
    ).toBe('LMS.DISCUSSION.POLICY_NOT_CONFIGURED');
    signPolicy(null);
    expect(
      await codeOf(appeals.appeal(actorOf(author), quarantineId, dto())),
    ).toBe('LMS.DISCUSSION.POLICY_NOT_CONFIGURED');
  });

  it('FR-003 the affected author records one appeal with provenance; the repeat returns it', async () => {
    signPolicy(14);
    const body = dto();
    const first = await appeals.appeal(actorOf(author), quarantineId, body);
    expect(await appeals.appeal(actorOf(author), quarantineId, body)).toEqual(
      first,
    );
    expect(first).toMatchObject({
      operation: 'appeal',
      object_id: reply,
      base_version: 2,
      result_version: 2,
    });
    const row = db.tables.lms_discussion_transitions.find(
      (r) => r.operation === 'appeal',
    );
    expect(row).toMatchObject({ scope_ref: quarantineId, actor_id: author });
  });

  it('FR-003 someone who is not the affected participant cannot appeal (no existence leak)', async () => {
    signPolicy(14);
    expect(
      await codeOf(appeals.appeal(actorOf(bystander), quarantineId, dto())),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
  });

  it('FR-003 a stale version or a closed window is denied with no state change', async () => {
    signPolicy(14);
    expect(
      await codeOf(
        appeals.appeal(actorOf(author), quarantineId, dto({ base_version: 1 })),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    const q = db.tables.lms_discussion_transitions.find(
      (r) => r.id === quarantineId,
    )!;
    q.created_at = new Date(Date.now() - 15 * 24 * 3600 * 1000);
    expect(
      await codeOf(appeals.appeal(actorOf(author), quarantineId, dto())),
    ).toBe('LMS.DISCUSSION.APPEAL_WINDOW_CLOSED');
    expect(
      db.count('lms_discussion_transitions', { operation: 'appeal' }),
    ).toBe(0);
  });

  it('FR-003 a report is not an appealable decision', async () => {
    signPolicy(14);
    const moderation = new LmsDiscussionModerationService(db.engine(), port);
    const report = await moderation.report(actorOf(bystander), reply, {
      intent_id: uuid(),
      base_version: 2,
      reason: 'x',
    });
    expect(
      await codeOf(
        appeals.appeal(actorOf(author), report.transition_id, dto()),
      ),
    ).toBe('LMS.MODERATION.INVALID_TARGET');
  });
});
