/** FR-013.a and FR-013.b: what the purge path does with governed records. */
import { LmsDiscussionRetentionService } from './lms-discussion-retention.service';
import {
  MemoryDb,
  MemoryPort,
  SCHOOL,
  TENANT,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

const scope = { tenant_id: TENANT, organization_id: SCHOOL };

function world() {
  const db = new MemoryDb();
  const port = new MemoryPort();
  const service = new LmsDiscussionRetentionService(db.engine(), port);
  const contribution = port.seed(uuid());
  const planId = uuid();
  const chain = uuid();
  db.tables.lms_discussion_retention_plans.push({
    id: planId,
    ...scope,
    purpose: 'discussion_content',
    status: 'approved',
    approved_at: new Date(),
    approved_by: uuid(),
    policy_ref: 'school-policy-v1',
  });
  db.tables.lms_discussion_retention_plan_items.push({
    id: uuid(),
    ...scope,
    plan_id: planId,
    item_kind: 'contribution',
    contribution_id: contribution,
  });
  const record = (version: number, over: Record<string, unknown> = {}) => {
    db.tables.lms_governed_records.push({
      id: uuid(),
      ...scope,
      family: 'discussion_retention',
      chain_id: chain,
      version_no: version,
      stage: 'published',
      action: 'approve',
      record_ref: planId,
      effective_until: null,
      ...over,
    });
  };
  const execute = () =>
    service.execute(actorOf(uuid()), planId, { intent_id: uuid() });
  return { db, port, contribution, record, execute };
}

const NOT_APPROVED = 'LMS.RETENTION.PLAN_NOT_APPROVED';

describe('retention executor and the version in force', () => {
  it('runs a plan whose publication is in force', async () => {
    const w = world();
    w.record(1);
    await expect(w.execute()).resolves.toMatchObject({ completed: 1 });
  });

  it('supersede sentinel: refuses a withdrawn, superseded or expired plan and removes nothing', async () => {
    const later = [{ action: 'withdraw', record_ref: null }, {}];
    for (const over of later) {
      const w = world();
      w.record(1);
      w.record(2, { record_ref: uuid(), ...over });
      expect(await codeOf(w.execute())).toBe(NOT_APPROVED);
      expect(w.port.redacted).toHaveLength(0);
    }
    const w = world();
    w.record(1, { effective_until: new Date('2000-01-01T00:00:00Z') });
    expect(await codeOf(w.execute())).toBe(NOT_APPROVED);
    expect(w.port.redacted).toHaveLength(0);
  });

  it('isolation sentinel: another school or tenant cannot supersede or claim the plan', async () => {
    for (const foreign of [
      { organization_id: uuid() },
      { tenant_id: uuid() },
    ]) {
      // A foreign record claiming this plan is not a publication of it here.
      const claimed = world();
      claimed.record(1, foreign);
      await expect(claimed.execute()).resolves.toMatchObject({ completed: 1 });
      // A later foreign version of the same chain does not supersede ours.
      const later = world();
      later.record(1);
      later.record(2, { record_ref: uuid(), ...foreign });
      await expect(later.execute()).resolves.toMatchObject({ completed: 1 });
    }
  });

  it('hold sentinel: takes the school lock before reading holds, and a hold placed during the wait wins', async () => {
    const w = world();
    w.record(1);
    w.db.whileWaiting = () => {
      w.db.tables.lms_discussion_holds.push({
        id: uuid(),
        ...scope,
        contribution_id: w.contribution,
        hold_ref: 'case',
        released_at: null,
      });
    };
    await expect(w.execute()).resolves.toMatchObject({
      completed: 0,
      excepted: 1,
    });
    expect(w.port.redacted).toHaveLength(0);
  });
});
