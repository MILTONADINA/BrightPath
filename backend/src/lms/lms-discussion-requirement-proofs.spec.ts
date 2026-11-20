import { LMS_DISCUSSION_CAPABILITY as CAP } from '../common/capabilities/lms-discussion.capabilities';
import { LmsDiscussionAppealService } from './lms-discussion-appeal.service';
import { LmsDiscussionBlockService } from './lms-discussion-block.service';
import { LmsDiscussionCorrectService } from './lms-discussion-correct.service';
import { LmsDiscussionCurationService } from './lms-discussion-curation.service';
import { LmsDiscussionLockService } from './lms-discussion-lock.service';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionPublishService } from './lms-discussion-publish.service';
import { LmsDiscussionRetentionService } from './lms-discussion-retention.service';
import { LmsDiscussionSafeguardingService } from './lms-discussion-safeguarding.service';
import {
  LmsNoApprovedSequentialUnlockingEnablement,
  LmsUnlockingEnablementGuard,
} from './lms-unlocking-enablement.guard';
import { LmsUnlockingGraphService } from './lms-unlocking-graph.service';
import {
  FORUM,
  MemoryDb,
  MemoryPort,
  SCHOOL,
  TENANT,
  actorOf,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

/**
 * Requirement-addressed proofs (feature 67). Each case runs the real service
 * against the in-memory Prisma/port boundary and asserts the persisted
 * provenance row and the minimum-disclosure view, not a configured mock.
 */
describe('BPB-LMS-DISCUSSION-UNLOCKING requirement proofs', () => {
  const author = uuid();
  const actor = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let topic: string;
  let reply: string;

  beforeEach(() => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, actor]);
    topic = port.seed(actor);
    reply = port.seed(author, topic);
  });

  /** The one persisted transition of an operation, scoped and attributed. */
  function rowOf(operation: string) {
    const rows = db.tables.lms_discussion_transitions.filter(
      (r) => r.operation === operation,
    );
    expect(rows).toHaveLength(1);
    return rows[0];
  }

  /** Minimum disclosure: the public view never carries reason or evidence. */
  function expectMinimumView(view: object) {
    expect(Object.keys(view)).not.toEqual(
      expect.arrayContaining(['reason', 'evidence_ref', 'actor_id']),
    );
    expect(JSON.stringify(view)).not.toContain('secret-reason');
  }

  it('BP-BLUEPRINT-0660-001 FR-001 publication is attributed to the current publisher and school, and a draft by a removed author never becomes visible', async () => {
    const service = new LmsDiscussionPublishService(db.engine(), port);
    const publisher = uuid();
    port.audience.add(publisher);
    const d = await service.draftTopic(actorOf(author), FORUM, {
      intent_id: uuid(),
      body: 'Week 4',
    });
    const published = await service.publish(actorOf(publisher), d.object_id, {
      intent_id: uuid(),
      base_version: 1,
    });
    expect(published).toMatchObject({
      operation: 'publish',
      result_version: 2,
    });
    expect(rowOf('publish')).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      actor_id: publisher,
      capability: CAP.TOPIC_PUBLISH,
      base_version: 1,
    });
    expect(rowOf('draft')).toMatchObject({
      actor_id: author,
      capability: CAP.TOPIC_DRAFT,
    });
    const second = await service.draftTopic(actorOf(author), FORUM, {
      intent_id: uuid(),
      body: 'Week 5',
    });
    port.audience.delete(author);
    expect(
      await codeOf(
        service.publish(actorOf(publisher), second.object_id, {
          intent_id: uuid(),
          base_version: 1,
        }),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    expect(
      db.count('lms_discussion_transitions', {
        operation: 'publish',
        object_id: second.object_id,
      }),
    ).toBe(0);
  });

  it('BP-BLUEPRINT-0661-001 FR-002 every moderation transition carries its own exact capability and discloses no reason in its view', async () => {
    const moderation = new LmsDiscussionModerationService(db.engine(), port);
    const report = await moderation.report(actorOf(actor), reply, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'secret-reason',
    });
    const quarantine = await moderation.quarantine(actorOf(actor), reply, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'secret-reason',
    });
    expectMinimumView(report);
    expectMinimumView(quarantine);
    expect(rowOf('report').capability).toBe(CAP.REPORT);
    expect(rowOf('quarantine').capability).toBe(CAP.QUARANTINE);
    expect(rowOf('report').capability).not.toBe(rowOf('quarantine').capability);
  });

  it('BP-BLUEPRINT-0661-APPEAL-001 FR-003 an appeal is its own transition under the appeal capability and keeps the moderated decision as provenance', async () => {
    const moderation = new LmsDiscussionModerationService(db.engine(), port);
    const q = await moderation.quarantine(actorOf(actor), reply, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'abuse',
    });
    db.tables.lms_discussion_policy_versions.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      appeal_window_days: 14,
      quarantine_hides_descendants: null,
      signed_at: new Date(),
      signed_by: uuid(),
    });
    const appeal = await new LmsDiscussionAppealService(
      db.engine(),
      port,
    ).appeal(actorOf(author), q.transition_id, {
      intent_id: uuid(),
      base_version: 2,
      reason: 'secret-reason',
    });
    expectMinimumView(appeal);
    expect(rowOf('appeal')).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      actor_id: author,
      capability: CAP.APPEAL,
      scope_ref: q.transition_id,
    });
    expect(rowOf('quarantine').id).toBe(q.transition_id);
  });

  it('BP-BLUEPRINT-0661-BLOCK-001 FR-004 a block is attributed to the moderator under the block capability and the blocked learner is the object, not the actor', async () => {
    const view = await new LmsDiscussionBlockService(db.engine(), port).block(
      actorOf(actor),
      author,
      {
        intent_id: uuid(),
        base_version: 1,
        reason: 'secret-reason',
        topic_id: topic,
      },
    );
    expectMinimumView(view);
    expect(rowOf('block')).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      actor_id: actor,
      object_id: author,
      object_kind: 'participant',
      capability: CAP.BLOCK,
    });
  });

  it('BP-BLUEPRINT-0661-CORRECT-001 FR-005 a correction is attributed to the author under the correct capability and leaves the original version readable in lineage', async () => {
    const view = await new LmsDiscussionCorrectService(
      db.engine(),
      port,
    ).correct(actorOf(author), reply, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'secret-reason',
      body: 'revised',
    });
    expectMinimumView(view);
    expect(rowOf('correct')).toMatchObject({
      organization_id: SCHOOL,
      actor_id: author,
      capability: CAP.CORRECT,
    });
    expect(port.posts.get(reply)?.body).toBe('text');
    expect(db.tables.lms_discussion_corrections[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      supersedes_version: 1,
      body: 'revised',
    });
  });

  it('BP-BLUEPRINT-0661-ENDORSE-001 FR-006 endorsement records the endorser and exact version under the endorse capability, never a role title', async () => {
    const view = await new LmsDiscussionCurationService(
      db.engine(),
      port,
    ).endorse(actorOf(actor), reply, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'secret-reason',
    });
    expectMinimumView(view);
    expect(rowOf('endorse')).toMatchObject({
      organization_id: SCHOOL,
      actor_id: actor,
      capability: CAP.ENDORSE,
      base_version: 1,
      object_id: reply,
    });
  });

  it('BP-BLUEPRINT-0661-ESCALATE-001 FR-007 an escalation keeps the safeguarding note out of the ordinary transition and records the escalate capability', async () => {
    const result = await new LmsDiscussionSafeguardingService(
      db.engine(),
      port,
    ).escalate(actorOf(actor), reply, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'secret-reason',
      safeguarding_note: 'secret-note',
    });
    expect(rowOf('escalate')).toMatchObject({
      organization_id: SCHOOL,
      actor_id: actor,
      capability: CAP.ESCALATE,
      reason: null,
    });
    expect(JSON.stringify(db.tables.lms_discussion_transitions)).not.toContain(
      'secret-',
    );
    expect(db.tables.lms_safeguarding_evidence).toEqual([
      expect.objectContaining({
        id: result.case_id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      }),
    ]);
  });

  it('BP-BLUEPRINT-0661-LOCK-001 FR-008 lock and reopen are separate transitions under separate capabilities, each from the current version', async () => {
    const lock = new LmsDiscussionLockService(db.engine(), port);
    await lock.lock(actorOf(actor), topic, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'off-topic',
    });
    await lock.reopen(actorOf(actor), topic, {
      intent_id: uuid(),
      base_version: 2,
      reason: 'resolved',
    });
    expect(rowOf('lock')).toMatchObject({
      capability: CAP.LOCK,
      base_version: 1,
      result_version: 2,
      organization_id: SCHOOL,
    });
    expect(rowOf('unlock')).toMatchObject({
      capability: CAP.REOPEN,
      base_version: 2,
      result_version: 3,
    });
  });

  it('BP-BLUEPRINT-0661-PIN-001 FR-009 a pin is attributed to the curator under the pin capability and changes no content version', async () => {
    const view = await new LmsDiscussionCurationService(db.engine(), port).pin(
      actorOf(actor),
      reply,
      {
        intent_id: uuid(),
        base_version: 1,
        reason: 'secret-reason',
      },
    );
    expectMinimumView(view);
    expect(rowOf('pin')).toMatchObject({
      organization_id: SCHOOL,
      actor_id: actor,
      capability: CAP.PIN,
      object_id: reply,
    });
    expect(port.posts.get(reply)?.body).toBe('text');
  });

  it('BP-BLUEPRINT-0661-QUARANTINE-001 FR-010 a quarantine advances the object version once and is attributed to the moderator, not to the author', async () => {
    const moderation = new LmsDiscussionModerationService(db.engine(), port);
    const view = await moderation.quarantine(actorOf(actor), reply, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'secret-reason',
    });
    expectMinimumView(view);
    expect(rowOf('quarantine')).toMatchObject({
      organization_id: SCHOOL,
      actor_id: actor,
      capability: CAP.QUARANTINE,
      base_version: 1,
      result_version: 2,
      state_changing: true,
    });
    expect(
      await codeOf(
        moderation.quarantine(actorOf(author), reply, {
          intent_id: uuid(),
          base_version: 2,
          reason: 'self',
        }),
      ),
    ).toBe('LMS.MODERATION.SEPARATION_OF_DUTIES');
  });

  it('BP-BLUEPRINT-0661-REPORT-001 FR-012 a report is non-state-changing, keeps the object version and is attributed to the reporter under the report capability', async () => {
    const view = await new LmsDiscussionModerationService(
      db.engine(),
      port,
    ).report(actorOf(actor), reply, {
      intent_id: uuid(),
      base_version: 1,
      reason: 'secret-reason',
    });
    expectMinimumView(view);
    expect(rowOf('report')).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      actor_id: actor,
      capability: CAP.REPORT,
      base_version: 1,
      result_version: 1,
      state_changing: false,
    });
  });

  it('BP-BLUEPRINT-0661-RETAIN-001 FR-013 execution records a scoped outcome per copy and never defaults a retention period', async () => {
    const planId = uuid();
    const scope = { tenant_id: TENANT, organization_id: SCHOOL };
    db.tables.lms_discussion_retention_plans.push({
      id: planId,
      ...scope,
      purpose: 'discussion_content',
      status: 'approved',
      approved_at: new Date(),
      approved_by: uuid(),
      policy_ref: 'synthetic matrix',
    });
    db.tables.lms_discussion_retention_plan_items.push({
      id: uuid(),
      ...scope,
      plan_id: planId,
      item_kind: 'contribution',
      contribution_id: reply,
    });
    const service = new LmsDiscussionRetentionService(db.engine(), port);
    const run = await service.execute(actorOf(uuid()), planId, {
      intent_id: uuid(),
    });
    expect(run).toMatchObject({ completed: 1, excepted: 0, remaining: 0 });
    expect(db.tables.lms_retention_outcomes).toEqual([
      expect.objectContaining({ ...scope, outcome: 'completed' }),
    ]);
    expect(port.redacted).toEqual([reply]);
    db.tables.lms_discussion_retention_plans[0].policy_ref = null;
    db.tables.lms_retention_outcomes.length = 0;
    expect(
      await codeOf(
        service.execute(actorOf(uuid()), planId, { intent_id: uuid() }),
      ),
    ).toBe('LMS.RETENTION.PLAN_NOT_APPROVED');
  });

  it('BP-BLUEPRINT-0662-001 FR-014 sequential unlocking is disabled by default, a self-requirement is a cycle, and a saved graph is scoped and attributed', async () => {
    const guard = new LmsUnlockingEnablementGuard(
      new LmsNoApprovedSequentialUnlockingEnablement(),
    );
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ user: { tenant_id: TENANT }, params: {} }),
      }),
    } as never;
    expect(await codeOf(guard.canActivate(ctx))).not.toBe('RESOLVED');

    const course = uuid();
    const A = '00000000-0000-4000-8000-00000000000a';
    const B = '00000000-0000-4000-8000-00000000000b';
    db.tables.courses.push({ id: course, tenant_id: TENANT });
    for (const [id, n] of [
      [A, 1],
      [B, 2],
    ] as const) {
      db.tables.course_units.push({
        id,
        tenant_id: TENANT,
        course_id: course,
        deleted_at: null,
        order_number: n,
      });
    }
    const graphs = new LmsUnlockingGraphService(db.prisma());
    const save = (edges: Array<[string, string]>, base: number) =>
      graphs.saveGraph(actorOf(actor), course, {
        intent_id: uuid(),
        organization_id: SCHOOL,
        base_version: base,
        edges: edges.map(([m, r]) => ({
          module_id: m,
          requires_module_id: r,
        })),
      });
    expect(await codeOf(save([[A, A]], 0))).toBe('LMS.PREREQUISITE.CYCLE');
    expect(db.count('lms_prerequisite_graph_versions')).toBe(0);
    await save([[A, B]], 0);
    expect(db.tables.lms_prerequisite_graph_versions[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_id: course,
      version: 1,
    });
  });
});
