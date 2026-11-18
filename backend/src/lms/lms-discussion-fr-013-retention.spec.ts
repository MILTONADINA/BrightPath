import { LmsDiscussionRetentionService } from './lms-discussion-retention.service';
import {
  MemoryDb,
  MemoryPort,
  OTHER_SCHOOL,
  SCHOOL,
  TENANT,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

describe('BPB-LMS-DISCUSSION-UNLOCKING FR-013 / US-67.5 retention plan (BP-BLUEPRINT-0661-RETAIN-AC-001)', () => {
  const worker = uuid();
  const author = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let service: LmsDiscussionRetentionService;
  let planId: string;
  let ordinary: string;
  let held: string;
  let sealed: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    service = new LmsDiscussionRetentionService(db.engine(), port);
    const topic = port.seed(author);
    ordinary = port.seed(author, topic);
    held = port.seed(author, topic);
    sealed = port.seed(author, topic);
    planId = uuid();
    const scope = { tenant_id: TENANT, organization_id: SCHOOL };
    db.tables.lms_discussion_retention_plans.push({
      id: planId,
      ...scope,
      purpose: 'discussion_content',
      status: 'approved',
      approved_at: new Date(),
      approved_by: uuid(),
      policy_ref: 'LB-08 synthetic matrix v1',
    });
    for (const [kind, id] of [
      ['contribution', ordinary],
      ['contribution', held],
      ['safeguarding_evidence', sealed],
    ]) {
      db.tables.lms_discussion_retention_plan_items.push({
        id: uuid(),
        ...scope,
        plan_id: planId,
        item_kind: kind,
        contribution_id: id,
      });
    }
    db.tables.lms_discussion_corrections.push({
      id: uuid(),
      ...scope,
      contribution_id: ordinary,
      version: 2,
      body: 'copy',
    });
    db.tables.lms_discussion_holds.push({
      id: uuid(),
      ...scope,
      contribution_id: held,
      hold_ref: 'legal hold',
      released_at: null,
    });
  });

  it('US-67.5 deletes only the permitted copy set, keeps the hold and the sealed record, and accounts for every copy', async () => {
    const run = await service.execute(actorOf(worker), planId, {
      intent_id: uuid(),
    });
    expect(run).toEqual({
      plan_id: planId,
      completed: 1,
      excepted: 2,
      remaining: 0,
    });
    expect(port.redacted).toEqual([ordinary]);
    expect(port.posts.has(ordinary)).toBe(true);
    expect(db.tables.lms_discussion_corrections[0].body).not.toBe('copy');
    const outcomes = db.tables.lms_retention_outcomes.map((o) => [
      o.contribution_id,
      o.outcome,
      o.exception_reason,
    ]);
    expect(outcomes).toEqual(
      expect.arrayContaining([
        [ordinary, 'completed', null],
        [held, 'excepted', 'hold'],
        [sealed, 'excepted', 'sealed_partition'],
      ]),
    );
    expect(db.tables.lms_discussion_retention_plans[0].status).toBe('executed');
  });

  it('FR-013 a re-run repeats no work', async () => {
    await service.execute(actorOf(worker), planId, { intent_id: uuid() });
    const again = await service.execute(actorOf(worker), planId, {
      intent_id: uuid(),
    });
    expect(again).toMatchObject({ completed: 0, excepted: 0, remaining: 0 });
    expect(db.count('lms_retention_outcomes')).toBe(3);
  });

  it('FR-013 an unapproved plan is refused and no period is invented', async () => {
    db.tables.lms_discussion_retention_plans[0].status = 'draft';
    expect(
      await codeOf(
        service.execute(actorOf(worker), planId, { intent_id: uuid() }),
      ),
    ).toBe('LMS.RETENTION.PLAN_NOT_APPROVED');
    db.tables.lms_discussion_retention_plans[0].status = 'approved';
    db.tables.lms_discussion_retention_plans[0].policy_ref = null;
    expect(
      await codeOf(
        service.execute(actorOf(worker), planId, { intent_id: uuid() }),
      ),
    ).toBe('LMS.RETENTION.PLAN_NOT_APPROVED');
    expect(port.redacted).toEqual([]);
  });

  it('FR-013 a plan in another school is not found', async () => {
    expect(
      await codeOf(
        service.execute(actorOf(worker, [OTHER_SCHOOL]), planId, {
          intent_id: uuid(),
        }),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
  });
});
