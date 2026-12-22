import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  LMS_DISCUSSION_CAPABILITY as CAP,
  LMS_DISCUSSION_CAPABILITIES,
} from '../common/capabilities/lms-discussion.capabilities';
import { LmsDiscussionCapabilityGuard } from './lms-discussion-capability.guard';
import type { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import { LmsDiscussionReplyService } from './lms-discussion-reply.service';
import { LmsUnlockingOverrideService } from './lms-unlocking-override.service';
import { LmsUnlockingStateService } from './lms-unlocking-state.service';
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
  OTHER_SCHOOL,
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

  /** A real capability guard over a grant source holding exactly `held`. */
  function guardHolding(held: readonly string[]) {
    const source = {
      has: jest.fn(),
      organizationsWith: jest.fn(async (_t: string, _a: string, cap: string) =>
        held.includes(cap) ? [SCHOOL] : [],
      ),
    };
    return new LmsDiscussionCapabilityGuard(
      new Reflector(),
      source as unknown as LmsDiscussionCapabilityService,
    );
  }
  /** The guard decision for a teacher-role actor on a route needing `cap`. */
  function routeDecision(
    guard: LmsDiscussionCapabilityGuard,
    cap: string,
  ): Promise<boolean> {
    const handler = () => undefined;
    Reflect.defineMetadata('lmsDiscussionCapability', cap, handler);
    const ctx = {
      getHandler: () => handler,
      getClass: () => class {},
      switchToHttp: () => ({
        getRequest: () => ({
          user: { sub: uuid(), tenant_id: TENANT, role: 'teacher' },
        }),
      }),
    } as unknown as ExecutionContext;
    return guard.canActivate(ctx);
  }
  /** Thread projection for `reader`, endorsements checked against `held`. */
  function projectionOf(reader: string, held: boolean) {
    const source = { has: jest.fn().mockResolvedValue(held) };
    return new LmsDiscussionReadService(
      db.engine(),
      source as unknown as LmsDiscussionCapabilityService,
      port,
    )
      .thread(actorOf(reader), topic, {})
      .then((page) => page.items.find((i) => i.id === reply));
  }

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

  it('BP-BLUEPRINT-0661-001 FR-002 every moderation transition (report, quarantine, block, escalate, correct, appeal) persists its own exact capability, and no role label or missing grant authorises any of them', async () => {
    const body = (over: Record<string, unknown> = {}) => ({
      intent_id: uuid(),
      base_version: 1,
      reason: 'secret-reason',
      ...over,
    });
    const target = () => port.seed(author, topic);
    const moderation = new LmsDiscussionModerationService(db.engine(), port);
    const views = [await moderation.report(actorOf(actor), target(), body())];
    const quarantined = target();
    const q = await moderation.quarantine(actorOf(actor), quarantined, body());
    views.push(q);
    views.push(
      await new LmsDiscussionBlockService(db.engine(), port).block(
        actorOf(actor),
        author,
        body({ topic_id: topic }),
      ),
    );
    await new LmsDiscussionSafeguardingService(db.engine(), port).escalate(
      actorOf(actor),
      target(),
      body({ safeguarding_note: 'secret-note' }),
    );
    views.push(
      await new LmsDiscussionCorrectService(db.engine(), port).correct(
        actorOf(author),
        target(),
        body({ body: 'revised' }),
      ),
    );
    db.tables.lms_discussion_policy_versions.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      appeal_window_days: 14,
      quarantine_hides_descendants: null,
      signed_at: new Date(),
      signed_by: uuid(),
    });
    views.push(
      await new LmsDiscussionAppealService(db.engine(), port).appeal(
        actorOf(author),
        q.transition_id,
        body({ base_version: 2 }),
      ),
    );
    views.forEach(expectMinimumView);
    const expected: Record<string, string> = {
      report: CAP.REPORT,
      quarantine: CAP.QUARANTINE,
      block: CAP.BLOCK,
      escalate: CAP.ESCALATE,
      correct: CAP.CORRECT,
      appeal: CAP.APPEAL,
    };
    for (const [operation, capability] of Object.entries(expected)) {
      expect(rowOf(operation).capability).toBe(capability);
    }
    expect(new Set(Object.values(expected)).size).toBe(6);

    // Authority is the exact capability: an actor with the title "teacher"
    // and every OTHER capability is refused, and the one capability admits.
    for (const capability of [
      ...Object.values(expected),
      CAP.RETENTION_EXECUTE,
    ]) {
      const others = LMS_DISCUSSION_CAPABILITIES.filter(
        (c) => c !== capability,
      );
      await expect(
        routeDecision(guardHolding(others), capability),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        routeDecision(guardHolding([capability]), capability),
      ).resolves.toBe(true);
    }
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

  it('BP-BLUEPRINT-0661-ENDORSE-001 FR-006 endorsement records the endorser and exact version under the endorse capability; a stale or unauthorised endorse writes nothing and a later correction or quarantine invalidates the projection without erasing the evidence', async () => {
    const curation = new LmsDiscussionCurationService(db.engine(), port);
    const dto = (base_version: number) => ({
      intent_id: uuid(),
      base_version,
      reason: 'secret-reason',
    });
    expect(await codeOf(curation.endorse(actorOf(actor), reply, dto(7)))).toBe(
      'LMS.MODERATION.STALE_VERSION',
    );
    expect(db.count('lms_discussion_transitions')).toBe(0);
    await expect(
      routeDecision(
        guardHolding(
          LMS_DISCUSSION_CAPABILITIES.filter((c) => c !== CAP.ENDORSE),
        ),
        CAP.ENDORSE,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const view = await curation.endorse(actorOf(actor), reply, dto(1));
    expectMinimumView(view);
    expect(rowOf('endorse')).toMatchObject({
      organization_id: SCHOOL,
      actor_id: actor,
      capability: CAP.ENDORSE,
      base_version: 1,
      object_id: reply,
    });
    expect(await projectionOf(author, true)).toMatchObject({
      endorsed_version: 1,
    });
    // Loss of authority invalidates the projection only.
    expect(await projectionOf(author, false)).toMatchObject({
      endorsed_version: null,
    });
    // An edit after the endorsement invalidates it, and a quarantine hides it.
    await new LmsDiscussionCorrectService(db.engine(), port).correct(
      actorOf(author),
      reply,
      { intent_id: uuid(), base_version: 2, reason: 'edit', body: 'changed' },
    );
    expect(await projectionOf(author, true)).toMatchObject({
      endorsed_version: null,
    });
    expect(await codeOf(curation.endorse(actorOf(actor), reply, dto(2)))).toBe(
      'LMS.MODERATION.STALE_VERSION',
    );
    await new LmsDiscussionModerationService(db.engine(), port).quarantine(
      actorOf(actor),
      reply,
      { intent_id: uuid(), base_version: 3, reason: 'abuse' },
    );
    expect(await projectionOf(author, true)).toMatchObject({
      endorsed_version: null,
      body: null,
    });
    expect(rowOf('endorse')).toMatchObject({ capability: CAP.ENDORSE });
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

  it('BP-BLUEPRINT-0661-LOCK-001 FR-008 lock and reopen are separate transitions under separate capabilities, each from the current version; after a lock no reply commits and reopening needs its own authority', async () => {
    const lock = new LmsDiscussionLockService(db.engine(), port);
    const replies = new LmsDiscussionReplyService(db.engine(), port);
    const dto = (base_version: number, reason = 'off-topic') => ({
      intent_id: uuid(),
      base_version,
      reason,
    });
    expect(await codeOf(lock.lock(actorOf(actor), topic, dto(9)))).toBe(
      'LMS.MODERATION.STALE_VERSION',
    );
    expect(db.count('lms_discussion_transitions')).toBe(0);
    await lock.lock(actorOf(actor), topic, dto(1));
    const before = port.posts.size;
    expect(
      await codeOf(
        replies.reply(actorOf(author), topic, {
          intent_id: uuid(),
          body: 'late',
        }),
      ),
    ).toBe('LMS.DISCUSSION.THREAD_LOCKED');
    expect(port.posts.size).toBe(before);
    expect(db.count('lms_discussion_transitions', { operation: 'reply' })).toBe(
      0,
    );
    // A locker without the reopen capability cannot reopen.
    await expect(
      routeDecision(guardHolding([CAP.LOCK]), CAP.REOPEN),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      routeDecision(guardHolding([CAP.REOPEN]), CAP.REOPEN),
    ).resolves.toBe(true);
    expect(await codeOf(lock.reopen(actorOf(actor), topic, dto(1)))).toBe(
      'LMS.MODERATION.STALE_VERSION',
    );
    await lock.reopen(actorOf(actor), topic, dto(2, 'resolved'));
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

  it('BP-BLUEPRINT-0661-PIN-001 FR-009 a pin is attributed to the curator under the pin capability, changes no content version and never discloses a quarantined or out-of-audience contribution', async () => {
    const curation = new LmsDiscussionCurationService(db.engine(), port);
    const pinDto = (base_version = 1) => ({
      intent_id: uuid(),
      base_version,
      reason: 'secret-reason',
    });
    const view = await curation.pin(actorOf(actor), reply, pinDto());
    expectMinimumView(view);
    expect(Object.keys(view)).not.toContain('body');
    expect(rowOf('pin')).toMatchObject({
      organization_id: SCHOOL,
      actor_id: actor,
      capability: CAP.PIN,
      object_id: reply,
    });
    expect(port.posts.get(reply)?.body).toBe('text');
    expect(await projectionOf(author, false)).toMatchObject({
      pinned: true,
      body: 'text',
    });
    await new LmsDiscussionModerationService(db.engine(), port).quarantine(
      actorOf(actor),
      reply,
      { intent_id: uuid(), base_version: 2, reason: 'abuse' },
    );
    const hidden = await projectionOf(author, false);
    expect(hidden).toMatchObject({
      pinned: false,
      body: null,
      state: 'quarantined',
    });
    expect(JSON.stringify(hidden)).not.toContain('text"');
    // Pinning a quarantined contribution, one outside the school scope, or
    // one the curator may no longer see is denied and writes nothing.
    const before = db.count('lms_discussion_transitions');
    expect(await codeOf(curation.pin(actorOf(actor), reply, pinDto(3)))).toBe(
      'LMS.MODERATION.INVALID_TARGET',
    );
    const foreign = port.seed(author, null, OTHER_SCHOOL);
    expect(await codeOf(curation.pin(actorOf(actor), foreign, pinDto()))).toBe(
      'LMS.DISCUSSION.NOT_FOUND',
    );
    const second = port.seed(author, topic);
    port.audience.delete(actor);
    expect(await codeOf(curation.pin(actorOf(actor), second, pinDto()))).toBe(
      'LMS.DISCUSSION.AUDIENCE_DENIED',
    );
    expect(db.count('lms_discussion_transitions')).toBe(before);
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

  it('BP-BLUEPRINT-0662-001 FR-014 sequential unlocking is disabled by default with the exact disabled-operation code, enabled only by an approved source, a self-requirement is a cycle, stale or revoked completion and layout order never unlock, and a saved graph is scoped and attributed', async () => {
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ user: { tenant_id: TENANT }, params: {} }),
      }),
    } as never;
    expect(
      await codeOf(
        new LmsUnlockingEnablementGuard(
          new LmsNoApprovedSequentialUnlockingEnablement(),
        ).canActivate(ctx),
      ),
    ).toBe('OPERATION.NOT_PERMITTED');
    const isEnabled = jest.fn().mockResolvedValue(true);
    await expect(
      new LmsUnlockingEnablementGuard({ isEnabled }).canActivate(ctx),
    ).resolves.toBe(true);
    expect(isEnabled).toHaveBeenCalledWith(TENANT, null);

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

    // A stale completion proof (v1 valid, latest v2 revoked) does not unlock
    // A, and moving the modules around in the layout does not either.
    const learner = uuid();
    const evidence = {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_id: course,
      module_id: B,
      learner_id: learner,
    };
    db.tables.lms_completion_evidence.push(
      { ...evidence, evidence_version: 1, revoked_at: null },
      { ...evidence, evidence_version: 2, revoked_at: new Date() },
    );
    const states = new LmsUnlockingStateService(db.prisma());
    const stateOfA = async () =>
      (
        await states.state(actorOf(learner), course, {
          organization_id: SCHOOL,
        })
      ).modules.find((m) => m.module_id === A);
    const locked = { module_id: A, unlocked: false, blocked_by: [B] };
    expect(await stateOfA()).toEqual(locked);
    db.tables.course_units[0].order_number = 2;
    db.tables.course_units[1].order_number = 1;
    db.tables.course_units.reverse();
    expect(await stateOfA()).toEqual(locked);
    // A correction appends authoritative proof before selecting it. Prior
    // revoked history remains intact; an old override alone cannot clear it.
    expect(db.count('lms_completion_evidence')).toBe(2);
    db.tables.lms_completion_evidence.push({
      ...evidence,
      evidence_version: 3,
      revoked_at: null,
    });
    await new LmsUnlockingOverrideService(db.prisma()).override(
      actorOf(actor),
      course,
      {
        intent_id: uuid(),
        organization_id: SCHOOL,
        kind: 'completion',
        module_id: B,
        learner_id: learner,
        corrected_version: 3,
        reason: 'revocation was an error',
      },
    );
    expect((await stateOfA())?.unlocked).toBe(true);
    expect(db.count('lms_unlock_overrides')).toBe(1);
    expect(db.count('lms_completion_evidence')).toBe(3);
  });
});
