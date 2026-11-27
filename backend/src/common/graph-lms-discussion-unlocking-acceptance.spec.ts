import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import * as policy from './graph-lms-discussion-unlocking-policy-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { LmsForumsLegacyBridge } from '../lms/lms-forums-legacy-bridge.helper';
import { LmsDiscussionAppealService } from '../lms/lms-discussion-appeal.service';
import { LmsDiscussionBlockService } from '../lms/lms-discussion-block.service';
import { LmsDiscussionCapabilityGuard } from '../lms/lms-discussion-capability.guard';
import { LmsDiscussionCapabilityService } from '../lms/lms-discussion-capability.service';
import { LmsDiscussionCorrectService } from '../lms/lms-discussion-correct.service';
import { LmsDiscussionCurationService } from '../lms/lms-discussion-curation.service';
import { LmsDiscussionLockService } from '../lms/lms-discussion-lock.service';
import { LmsDiscussionModerationService } from '../lms/lms-discussion-moderation.service';
import { LmsDiscussionPublishService } from '../lms/lms-discussion-publish.service';
import { LmsDiscussionReadService } from '../lms/lms-discussion-read.service';
import { LmsDiscussionReplyService } from '../lms/lms-discussion-reply.service';
import { LmsDiscussionRetentionService } from '../lms/lms-discussion-retention.service';
import { LmsDiscussionSafeguardingService } from '../lms/lms-discussion-safeguarding.service';
import { LmsUnlockingController } from '../lms/lms-unlocking.controller';
import { LmsCapabilityGuard } from '../lms/lms-capability.guard';
import {
  LmsNoApprovedSequentialUnlockingEnablement,
  LmsUnlockingEnablementGuard,
  type LmsSequentialUnlockingEnablementSource,
} from '../lms/lms-unlocking-enablement.guard';
import { LmsUnlockingGraphService } from '../lms/lms-unlocking-graph.service';
import { LmsUnlockingStateService } from '../lms/lms-unlocking-state.service';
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
} from '../lms/lms-discussion.spec-helper';

/**
 * BPB-LMS-DISCUSSION-UNLOCKING D5 acceptance: adverse, mutation and
 * mixed-version cases that drive the REAL feature-67 services (and the real
 * D2 policy boundary) against the stateful in-memory doubles. Where a case
 * proves a boundary, a deliberately broken input (a mutated audience, a
 * mutated enablement source) is shown to change the outcome, so the
 * assertion cannot pass vacuously. "Legacy" rows are seeded straight into
 * the port (old writer) and then read and moderated by the new path (mixed
 * version over the same rows).
 */

/** Port whose audience predicate is mutated to "everyone is a member". */
class OpenAudiencePort extends MemoryPort {
  async isCurrentAudience(): Promise<boolean> {
    return true;
  }
}

describe('graph-lms-discussion-unlocking acceptance', () => {
  const author = uuid();
  const learner = uuid();
  const peer = uuid();
  const moderator = uuid();
  const outsider = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let replies: LmsDiscussionReplyService;
  let bridge: LmsForumsLegacyBridge;
  let moderation: LmsDiscussionModerationService;
  let topic: string;

  const wire = (p: MemoryPort) => {
    port = p;
    port.audience = new Set([author, learner, peer, moderator]);
    replies = new LmsDiscussionReplyService(db.engine(), port);
    bridge = new LmsForumsLegacyBridge(db.engine(), port, replies);
    moderation = new LmsDiscussionModerationService(db.engine(), port);
    topic = port.seed(moderator);
  };

  beforeEach(() => {
    db = new MemoryDb();
    wire(new MemoryPort());
  });

  const transition = <T extends Record<string, unknown>>(
    over: T = {} as T,
  ) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'reasoned decision',
    ...over,
  });
  const legacyPost = (actorId: string, parentId: string) =>
    bridge.createPost(actorOf(actorId), FORUM, {
      content: 'legacy body',
      parent_post_id: parentId,
      intent_id: uuid(),
    });
  const read = (
    actorId: string,
    capability = new LmsDiscussionCapabilityService(),
  ) =>
    new LmsDiscussionReadService(db.engine(), capability, port).thread(
      actorOf(actorId),
      topic,
      {},
    );

  it('BP-BLUEPRINT-0660-AC-001: Revoke a course participant between topic draft and publication', async () => {
    const topics = () => new LmsDiscussionPublishService(db.engine(), port);
    const draftAndRevoke = async () => {
      const d = await topics().draftTopic(actorOf(author), FORUM, {
        intent_id: uuid(),
        body: 'Draft question',
      });
      port.audience.delete(author);
      return codeOf(
        topics().publish(actorOf(moderator), d.object_id, {
          intent_id: uuid(),
          base_version: 1,
        }),
      );
    };
    expect(await draftAndRevoke()).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    expect(
      db.count('lms_discussion_transitions', { operation: 'publish' }),
    ).toBe(0);
    // Mutation: with the audience predicate broken, the same journey publishes.
    db = new MemoryDb();
    wire(new OpenAudiencePort());
    expect(await draftAndRevoke()).toBe('RESOLVED');
  });

  it('BP-BLUEPRINT-0661-AC-001: Hide a reported reply in the browser while the direct API remains accessible', async () => {
    const legacy = port.seed(author, topic);
    await moderation.report(actorOf(peer), legacy, transition());
    expect((await read(learner)).items.find((i) => i.id === legacy)?.body).toBe(
      'text',
    );
    await moderation.quarantine(actorOf(moderator), legacy, transition());
    for (const reader of [learner, peer, author, moderator]) {
      const item = (await read(reader)).items.find((i) => i.id === legacy);
      expect(item).toMatchObject({ state: 'quarantined', body: null });
      expect(JSON.stringify(item)).not.toContain('"text"');
    }
    expect(await codeOf(read(outsider))).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
  });

  it('BP-BLUEPRINT-0661-APPEAL-AC-001: An authorized appeal succeeds and a stale or unauthorized appeal is denied', async () => {
    const reply = port.seed(author, topic);
    const q = await moderation.quarantine(
      actorOf(moderator),
      reply,
      transition(),
    );
    const appeals = new LmsDiscussionAppealService(db.engine(), port);
    const dto = transition({ base_version: 2 });
    expect(
      await codeOf(appeals.appeal(actorOf(author), q.transition_id, dto)),
    ).toBe('LMS.DISCUSSION.POLICY_NOT_CONFIGURED');
    db.tables.lms_discussion_policy_versions.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      appeal_window_days: 14,
      quarantine_hides_descendants: null,
      signed_at: new Date(),
      signed_by: uuid(),
    });
    const first = await appeals.appeal(actorOf(author), q.transition_id, dto);
    expect(await appeals.appeal(actorOf(author), q.transition_id, dto)).toEqual(
      first,
    );
    expect(
      await codeOf(
        appeals.appeal(
          actorOf(peer),
          q.transition_id,
          transition({ base_version: 2 }),
        ),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    expect(
      db.count('lms_discussion_transitions', { operation: 'appeal' }),
    ).toBe(1);
  });

  it('BP-BLUEPRINT-0661-BLOCK-AC-001: An authorized block succeeds and a stale or unauthorized block is denied', async () => {
    const blocks = new LmsDiscussionBlockService(db.engine(), port);
    const otherTopic = port.seed(moderator);
    expect(
      await codeOf(
        blocks.block(
          actorOf(moderator, [OTHER_SCHOOL]),
          learner,
          transition({ topic_id: topic }),
        ),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    await blocks.block(
      actorOf(moderator),
      learner,
      transition({ topic_id: topic }),
    );
    expect(await codeOf(legacyPost(learner, topic))).toBe(
      'LMS.DISCUSSION.PARTICIPANT_BLOCKED',
    );
    await expect(legacyPost(learner, otherTopic)).resolves.toMatchObject({
      operation: 'reply',
    });
  });

  it('BP-BLUEPRINT-0661-CORRECT-AC-001: An authorized correction succeeds and a stale or unauthorized correction is denied', async () => {
    const posted = await legacyPost(author, topic);
    const corrections = new LmsDiscussionCorrectService(db.engine(), port);
    const dto = (over: Record<string, unknown> = {}) =>
      transition({ body: 'corrected', ...over });
    expect(
      await codeOf(
        corrections.correct(actorOf(moderator), posted.object_id, dto()),
      ),
    ).toBe('LMS.DISCUSSION.NOT_AUTHOR');
    await corrections.correct(actorOf(author), posted.object_id, dto());
    expect(
      await codeOf(
        corrections.correct(actorOf(author), posted.object_id, dto()),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(
      (await read(learner)).items.find((i) => i.id === posted.object_id),
    ).toMatchObject({ body: 'corrected', version: 2 });
    expect(port.posts.get(posted.object_id)?.body).toBe('legacy body');
  });

  it('BP-BLUEPRINT-0661-ENDORSE-AC-001: Endorse the correct answer version under current teaching authority', async () => {
    const answer = port.seed(author, topic);
    const capability = {
      has: jest.fn().mockResolvedValue(true),
      organizationsWith: jest.fn(),
    } as unknown as LmsDiscussionCapabilityService;
    const curation = new LmsDiscussionCurationService(db.engine(), port);
    await curation.endorse(actorOf(moderator), answer, transition());
    const view = async () =>
      (await read(learner, capability)).items.find((i) => i.id === answer);
    expect(await view()).toMatchObject({ endorsed_version: 1 });
    await new LmsDiscussionCorrectService(db.engine(), port).correct(
      actorOf(author),
      answer,
      transition({ base_version: 2, body: 'edited answer' }),
    );
    expect(await view()).toMatchObject({
      endorsed_version: null,
      body: 'edited answer',
    });
    expect(
      db.count('lms_discussion_transitions', { operation: 'endorse' }),
    ).toBe(1);
  });

  it('BP-BLUEPRINT-0661-ESCALATE-AC-001: An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied', async () => {
    const reply = port.seed(author, topic);
    const safeguarding = new LmsDiscussionSafeguardingService(
      db.engine(),
      port,
    );
    const dto = transition({ safeguarding_note: 'private disclosure' });
    const first = await safeguarding.escalate(actorOf(moderator), reply, dto);
    expect(await safeguarding.escalate(actorOf(moderator), reply, dto)).toEqual(
      first,
    );
    expect(db.count('lms_safeguarding_evidence')).toBe(1);
    expect(JSON.stringify(await read(learner))).not.toContain(
      'private disclosure',
    );
    expect(
      await codeOf(
        safeguarding.escalate(
          actorOf(outsider),
          reply,
          transition({ safeguarding_note: 'x' }),
        ),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
  });

  it('BP-BLUEPRINT-0661-LOCK-AC-001: Lock a thread and race a reply', async () => {
    let seed = 13;
    const rand = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    for (let i = 0; i < 200; i++) {
      db = new MemoryDb();
      wire(new MemoryPort());
      const locks = new LmsDiscussionLockService(db.engine(), port);
      const lockAt = Math.floor(rand() * 4);
      let locked = false;
      for (let step = 0; step < 4; step++) {
        if (step === lockAt) {
          await locks.lock(actorOf(moderator), topic, transition());
          locked = true;
        }
        const via =
          step % 2 === 0
            ? legacyPost(learner, topic)
            : replies.reply(actorOf(learner), topic, {
                intent_id: uuid(),
                body: 'r',
              });
        expect(await codeOf(via)).toBe(
          locked ? 'LMS.DISCUSSION.THREAD_LOCKED' : 'RESOLVED',
        );
      }
    }
  });

  it('BP-BLUEPRINT-0661-PIN-AC-001: Pin an eligible contribution then change its audience or quarantine it', async () => {
    const legacy = port.seed(author, topic);
    const curation = new LmsDiscussionCurationService(db.engine(), port);
    await curation.pin(actorOf(moderator), legacy, transition());
    expect(
      (await read(learner)).items.find((i) => i.id === legacy),
    ).toMatchObject({ pinned: true });
    await moderation.quarantine(
      actorOf(moderator),
      legacy,
      transition({ base_version: 2 }),
    );
    const after = (await read(learner)).items.find((i) => i.id === legacy);
    expect(after).toMatchObject({ pinned: false, body: null });
    port.audience.delete(learner);
    expect(await codeOf(read(learner))).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
  });

  it('BP-BLUEPRINT-0661-QUARANTINE-AC-001: An authorized quarantine succeeds and a stale or unauthorized quarantine is denied', async () => {
    const posted = await legacyPost(author, topic);
    const id = posted.object_id;
    expect(
      await codeOf(moderation.quarantine(actorOf(author), id, transition())),
    ).toBe('LMS.MODERATION.SEPARATION_OF_DUTIES');
    expect(
      await codeOf(moderation.quarantine(actorOf(outsider), id, transition())),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    const body = transition();
    const first = await moderation.quarantine(actorOf(moderator), id, body);
    expect(await moderation.quarantine(actorOf(moderator), id, body)).toEqual(
      first,
    );
    expect(
      await codeOf(moderation.quarantine(actorOf(moderator), id, transition())),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(
      db.count('lms_discussion_transitions', { operation: 'quarantine' }),
    ).toBe(1);
  });

  it('BP-BLUEPRINT-0661-REPLY-AC-001: Create one attributable reply under current thread policy', async () => {
    const viaLegacy = await legacyPost(learner, topic);
    const viaNew = await replies.reply(actorOf(peer), topic, {
      intent_id: uuid(),
      body: 'new route',
    });
    const items = (await read(author)).items;
    expect(items.map((i) => i.id)).toEqual(
      expect.arrayContaining([topic, viaLegacy.object_id, viaNew.object_id]),
    );
    expect(items.find((i) => i.id === viaLegacy.object_id)).toMatchObject({
      author_id: learner,
      parent_id: topic,
    });
    const before = port.posts.size;
    expect(
      await codeOf(
        bridge.createPost(actorOf(learner), FORUM, {
          content: 'with file',
          parent_post_id: topic,
          intent_id: uuid(),
          attachments: { file: 'x' },
        }),
      ),
    ).toBe('OPERATION.NOT_PERMITTED');
    expect(port.posts.size).toBe(before);
    expect(db.count('lms_discussion_transitions', { operation: 'reply' })).toBe(
      2,
    );
  });

  it('BP-BLUEPRINT-0661-FRESH022-AC-001: Reply to an authorized parent reply and quarantine the parent', async () => {
    const p1 = await legacyPost(peer, topic);
    const mine = await legacyPost(learner, p1.object_id);
    const foreign = port.seed(peer, null, OTHER_SCHOOL);
    expect(await codeOf(legacyPost(learner, foreign))).toBe(
      'LMS.DISCUSSION.NOT_FOUND',
    );
    await moderation.quarantine(actorOf(moderator), p1.object_id, transition());
    const items = (await read(learner)).items;
    expect(items.find((i) => i.id === mine.object_id)).toMatchObject({
      state: 'withheld',
      body: null,
    });
    expect(port.posts.get(mine.object_id)?.body).toBe('legacy body');
    expect(await codeOf(legacyPost(learner, p1.object_id))).toBe(
      'LMS.DISCUSSION.PARENT_INVALID',
    );
  });

  it('BP-BLUEPRINT-0661-REPORT-AC-001: An authorized report succeeds and a stale or unauthorized report is denied', async () => {
    const posted = await legacyPost(author, topic);
    const body = transition();
    const first = await moderation.report(
      actorOf(peer),
      posted.object_id,
      body,
    );
    expect(
      await moderation.report(actorOf(peer), posted.object_id, body),
    ).toEqual(first);
    expect(
      await codeOf(
        moderation.report(actorOf(outsider), posted.object_id, transition()),
      ),
    ).toBe('LMS.DISCUSSION.AUDIENCE_DENIED');
    expect(
      (await read(learner)).items.find((i) => i.id === posted.object_id),
    ).toMatchObject({ state: 'visible' });
    expect(
      db.count('lms_discussion_transitions', { operation: 'report' }),
    ).toBe(1);
  });

  it('BP-BLUEPRINT-0661-RETAIN-AC-001: Apply a synthetic approved retention plan', async () => {
    const retention = new LmsDiscussionRetentionService(db.engine(), port);
    const ordinary = port.seed(author, topic);
    const held = (await legacyPost(author, topic)).object_id;
    const planId = uuid();
    const scope = { tenant_id: TENANT, organization_id: SCHOOL };
    db.tables.lms_discussion_retention_plans.push({
      id: planId,
      ...scope,
      purpose: 'discussion_content',
      status: 'approved',
      approved_at: new Date(),
      approved_by: uuid(),
      policy_ref: 'synthetic matrix v1',
    });
    for (const id of [ordinary, held]) {
      db.tables.lms_discussion_retention_plan_items.push({
        id: uuid(),
        ...scope,
        plan_id: planId,
        item_kind: 'contribution',
        contribution_id: id,
      });
    }
    db.tables.lms_discussion_holds.push({
      id: uuid(),
      ...scope,
      contribution_id: held,
      hold_ref: 'legal hold',
      released_at: null,
    });
    const worker = actorOf(uuid());
    expect(
      await retention.execute(worker, planId, { intent_id: uuid() }),
    ).toMatchObject({ completed: 1, excepted: 1, remaining: 0 });
    expect(port.redacted).toEqual([ordinary]);
    expect(
      await retention.execute(worker, planId, { intent_id: uuid() }),
    ).toMatchObject({ completed: 0, excepted: 0, remaining: 0 });
    expect(policy.assertLmsSchoolInScope(worker, SCHOOL)).toBe(SCHOOL);
  });

  it('BP-BLUEPRINT-0662-AC-001: Create a prerequisite cycle or stale completion proof and reorder modules', async () => {
    // Separately enabled: deny by default, before any capability read.
    expect(
      Reflect.getMetadata(GUARDS_METADATA, LmsUnlockingController),
    ).toEqual([
      SupabaseGuard,
      // Feature 66 FR-001: the shared LMS capability-profile guard (the
      // tenant 'discussion' release-profile gate, not the actor's capability)
      // runs first, as in material-progress.controller.spec.ts.
      LmsCapabilityGuard,
      LmsUnlockingEnablementGuard,
      LmsDiscussionCapabilityGuard,
    ]);
    const ctx = () =>
      new ExecutionContextHost([
        { user: { sub: learner, tenant_id: TENANT }, params: { id: uuid() } },
      ]);
    const guard = (source: LmsSequentialUnlockingEnablementSource) =>
      new LmsUnlockingEnablementGuard(source).canActivate(ctx());
    expect(
      await codeOf(guard(new LmsNoApprovedSequentialUnlockingEnablement())),
    ).toBe('OPERATION.NOT_PERMITTED');
    expect(await codeOf(guard({ isEnabled: async () => 'yes' as never }))).toBe(
      'OPERATION.NOT_PERMITTED',
    );
    // Mutation: only an explicit approved enablement admits the route.
    await expect(guard({ isEnabled: async () => true })).resolves.toBe(true);

    // The graph and state primitives behind the (disabled) routes.
    const course = uuid();
    const [A, B] = [
      '00000000-0000-4000-8000-00000000000a',
      '00000000-0000-4000-8000-00000000000b',
    ];
    db.tables.courses.push({ id: course, tenant_id: TENANT });
    for (const [id, order] of [
      [A, 1],
      [B, 2],
    ] as const) {
      db.tables.course_units.push({
        id,
        tenant_id: TENANT,
        course_id: course,
        deleted_at: null,
        order_number: order,
      });
    }
    const graphs = new LmsUnlockingGraphService(db.prisma());
    const states = new LmsUnlockingStateService(db.prisma());
    const save = (edges: Array<[string, string]>, base: number) =>
      graphs.saveGraph(actorOf(moderator), course, {
        intent_id: uuid(),
        organization_id: SCHOOL,
        base_version: base,
        edges: edges.map(([m, r]) => ({ module_id: m, requires_module_id: r })),
      });
    expect(
      await codeOf(
        save(
          [
            [A, B],
            [B, A],
          ],
          0,
        ),
      ),
    ).toBe('LMS.PREREQUISITE.CYCLE');
    await save([[A, B]], 0);
    db.tables.lms_completion_evidence.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      course_id: course,
      module_id: B,
      learner_id: learner,
      evidence_version: 1,
      revoked_at: new Date(),
    });
    const before = await states.state(actorOf(learner), course, {
      organization_id: SCHOOL,
    });
    db.tables.course_units.forEach((u) => {
      u.order_number = 10 - (u.order_number as number);
    });
    db.tables.course_units.reverse();
    const reordered = await states.state(actorOf(learner), course, {
      organization_id: SCHOOL,
    });
    expect(reordered).toEqual(before);
    expect(before.modules.find((m) => m.module_id === A)).toEqual({
      module_id: A,
      unlocked: false,
      blocked_by: [B],
    });
    expect(
      policy.findLmsPrerequisiteCycle([
        { module_id: A, requires_module_id: A },
      ]),
    ).toEqual({ module_id: A, requires_module_id: A });
  });
});
