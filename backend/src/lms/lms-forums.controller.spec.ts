import { LmsForumTopicService } from './lms-forum-topic.service';
import { LMS_FORUM_GRANTS } from '../common/capabilities/lms-forum.capabilities';
import { lmsDiscussionActor } from './lms-discussion-unlocking.helper';
import { Test, TestingModule } from '@nestjs/testing';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { LmsForumsController } from './lms-forums.controller';
import { LmsForumsService } from './lms-forums.service';
import { LmsForumsLegacyBridge } from './lms-forums-legacy-bridge.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import {
  LMS_DISCUSSION_CAPABILITY_KEY,
  LmsDiscussionCapabilityGuard,
} from './lms-discussion-capability.guard';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LMS_DISCUSSION_CONTRIBUTIONS } from './lms-discussion-contribution.port';
import { LmsDiscussionTransitionEngine } from './lms-discussion-transition.engine';
import { LmsDiscussionUnlockingController } from './lms-discussion-unlocking.controller';
import { LmsDiscussionCurationController } from './lms-discussion-curation.controller';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionBlockService } from './lms-discussion-block.service';
import { LmsDiscussionSafeguardingService } from './lms-discussion-safeguarding.service';
import { LmsDiscussionAppealService } from './lms-discussion-appeal.service';
import { LmsDiscussionCurationService } from './lms-discussion-curation.service';
import { LmsDiscussionRetentionService } from './lms-discussion-retention.service';
import { LmsDiscussionLockService } from './lms-discussion-lock.service';
import { LmsDiscussionReplyService } from './lms-discussion-reply.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import {
  FORUM,
  MemoryDb,
  MemoryPort,
  OTHER_SCHOOL,
  SCHOOL,
  TENANT,
  codeOf,
  uuid,
} from './lms-discussion.spec-helper';

const allow = { canActivate: () => true };

describe('LmsForumsController', () => {
  let controller: LmsForumsController;
  const service = { createForum: jest.fn() };
  const bridge = { createPost: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsForumsController],
      providers: [
        { provide: LmsForumsService, useValue: service },
        { provide: LmsForumsLegacyBridge, useValue: bridge },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(allow)
      .overrideGuard(RolesGuard)
      .useValue(allow)
      .overrideGuard(LmsCapabilityGuard)
      .useValue(allow)
      .overrideGuard(LmsDiscussionCapabilityGuard)
      .useValue(allow)
      .compile();
    controller = module.get(LmsForumsController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = {
    user: { sub: 'u1', tenant_id: 't1' },
    organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
  };

  it('OP-DEDUP-FORUMS no longer binds the legacy POST /lms/forums create (feature 68 owns it)', () => {
    expect((controller as unknown as Record<string, unknown>).createForum).toBeUndefined();
  });

  it('routes createPost through the reply bridge with the capability-scoped actor', async () => {
    bridge.createPost.mockResolvedValue({ transition_id: 'tr1' });
    const dto = { content: 'hello', parent_post_id: 'p1', intent_id: 'i1' };
    const out = await controller.createPost('forum-1', dto, req);
    expect(bridge.createPost).toHaveBeenCalledWith(
      { tenantId: 't1', actorId: 'u1', organizationIds: ['school-1'] },
      'forum-1',
      dto,
    );
    expect(out).toEqual({ transition_id: 'tr1' });
  });

  it('gates the legacy post by the exact reply capability, not a role label', () => {
    const handler = LmsForumsController.prototype.createPost;
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toEqual([
      LmsDiscussionCapabilityGuard,
    ]);
    expect(Reflect.getMetadata(LMS_DISCUSSION_CAPABILITY_KEY, handler)).toBe(
      LMS_DISCUSSION_CAPABILITY.REPLY,
    );
    expect(Reflect.getMetadata(GUARDS_METADATA, LmsForumsController)).toEqual([
      SupabaseGuard,
      LmsCapabilityGuard,
    ]);
  });
});

describe('BPB-LMS-DISCUSSION-UNLOCKING D4 joined journey', () => {
  const author = uuid();
  const learner = uuid();
  const peer = uuid();
  const moderator = uuid();
  const worker = uuid();
  let db: MemoryDb;
  let port: MemoryPort;
  let forums: LmsForumsController;
  let moderation: LmsDiscussionUnlockingController;
  let curation: LmsDiscussionCurationController;
  let reads: LmsDiscussionReadService;
  let locks: LmsDiscussionLockService;
  let topic: string;

  beforeEach(async () => {
    db = new MemoryDb();
    port = new MemoryPort();
    port.audience = new Set([author, learner, peer, moderator]);
    topic = port.seed(moderator);
    const module = await Test.createTestingModule({
      controllers: [
        LmsForumsController,
        LmsDiscussionUnlockingController,
        LmsDiscussionCurationController,
      ],
      providers: [
        { provide: PrismaService, useValue: db.prisma() },
        { provide: LMS_DISCUSSION_CONTRIBUTIONS, useValue: port },
        LmsDiscussionTransitionEngine,
        LmsDiscussionCapabilityService,
        LmsForumsService,
        LmsForumsLegacyBridge,
        LmsDiscussionReplyService,
        LmsDiscussionReadService,
        LmsDiscussionModerationService,
        LmsDiscussionBlockService,
        LmsDiscussionSafeguardingService,
        LmsDiscussionAppealService,
        LmsDiscussionCurationService,
        LmsDiscussionRetentionService,
        LmsDiscussionLockService,
        LmsForumTopicService,
        { provide: LMS_FORUM_GRANTS, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(allow)
      .overrideGuard(RolesGuard)
      .useValue(allow)
      .overrideGuard(LmsCapabilityGuard)
      .useValue(allow)
      .overrideGuard(LmsDiscussionCapabilityGuard)
      .useValue(allow)
      .compile();
    forums = module.get(LmsForumsController);
    moderation = module.get(LmsDiscussionUnlockingController);
    curation = module.get(LmsDiscussionCurationController);
    reads = module.get(LmsDiscussionReadService);
    locks = module.get(LmsDiscussionLockService);
  });

  /** A request after the capability guard granted the route in `orgs`. */
  const reqOf = (actorId: string, orgs: string[] = [SCHOOL]): any => ({
    user: { sub: actorId, tenant_id: TENANT },
    organizationScope: { tenantWide: false, organizationIds: orgs },
  });
  const post = (actorId: string, parentId: string, intentId = uuid()) =>
    forums.createPost(
      FORUM,
      { content: 'joined reply', parent_post_id: parentId, intent_id: intentId },
      reqOf(actorId),
    );
  const transition = <T extends Record<string, unknown>>(
    over: T = {} as T,
  ) => ({
    intent_id: uuid(),
    base_version: 1,
    reason: 'reasoned decision',
    ...over,
  });

  it('BP-BLUEPRINT-0661-BLOCK-AC-001: An authorized block succeeds and a stale or unauthorized block is denied', async () => {
    expect(
      await codeOf(
        moderation.block(
          learner,
          transition({ topic_id: topic, base_version: 3 }) as never,
          reqOf(moderator),
        ),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(
      await codeOf(
        moderation.block(
          moderator,
          transition({ topic_id: topic }) as never,
          reqOf(moderator),
        ),
      ),
    ).toBe('LMS.MODERATION.INVALID_TARGET');
    await expect(
      moderation.block(
        learner,
        transition({ topic_id: topic }) as never,
        reqOf(moderator),
      ),
    ).resolves.toMatchObject({ operation: 'block', object_id: learner });
    expect(await codeOf(post(learner, topic))).toBe(
      'LMS.DISCUSSION.PARTICIPANT_BLOCKED',
    );
    await expect(post(peer, topic)).resolves.toMatchObject({
      operation: 'reply',
    });
  });

  it('BP-BLUEPRINT-0661-ESCALATE-AC-001: An authorized safeguarding escalation succeeds and a stale or unauthorized safeguarding escalation is denied', async () => {
    const posted = await post(author, topic);
    const dto = (over: Record<string, unknown> = {}) =>
      transition({ safeguarding_note: 'sealed detail', ...over }) as never;
    expect(
      await codeOf(
        moderation.escalate(
          posted.object_id,
          dto({ base_version: 2 }),
          reqOf(moderator),
        ),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    expect(
      await codeOf(
        moderation.escalate(
          posted.object_id,
          dto(),
          reqOf(moderator, [OTHER_SCHOOL]),
        ),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    const result = await moderation.escalate(
      posted.object_id,
      dto(),
      reqOf(moderator),
    );
    expect(Object.keys(result).sort()).toEqual(['case_id', 'transition_id']);
    expect(db.count('lms_safeguarding_evidence')).toBe(1);
  });

  it('BP-BLUEPRINT-0661-LOCK-AC-001: Lock a thread and race a reply', async () => {
    const before = await post(learner, topic);
    // OP-DEDUP-FU-FORUM-LOCK: the HTTP lock now acts on feature 68 topic records;
    // the 0661 contribution lock engine is exercised through its service.
    await locks.lock(lmsDiscussionActor(reqOf(moderator)), topic, transition() as never);
    expect(await codeOf(post(learner, topic))).toBe(
      'LMS.DISCUSSION.THREAD_LOCKED',
    );
    expect(port.posts.has(before.object_id)).toBe(true);
    expect(port.threadLocks.filter((t) => t === topic).length).toBe(3);
    await locks.reopen(
      lmsDiscussionActor(reqOf(moderator)),
      topic,
      transition({ base_version: 2 }) as never,
    );
    await expect(post(learner, topic)).resolves.toMatchObject({
      operation: 'reply',
    });
  });

  it('BP-BLUEPRINT-0661-QUARANTINE-AC-001: An authorized quarantine succeeds and a stale or unauthorized quarantine is denied', async () => {
    const posted = await post(author, topic);
    expect(
      await codeOf(
        moderation.quarantine(
          posted.object_id,
          transition() as never,
          reqOf(author),
        ),
      ),
    ).toBe('LMS.MODERATION.SEPARATION_OF_DUTIES');
    expect(
      await codeOf(
        moderation.quarantine(
          posted.object_id,
          transition({ base_version: 2 }) as never,
          reqOf(moderator),
        ),
      ),
    ).toBe('LMS.MODERATION.STALE_VERSION');
    await moderation.quarantine(
      posted.object_id,
      transition() as never,
      reqOf(moderator),
    );
    expect(await codeOf(post(learner, posted.object_id))).toBe(
      'LMS.DISCUSSION.PARENT_INVALID',
    );
  });

  it('BP-BLUEPRINT-0661-REPLY-AC-001: Create one attributable reply under current thread policy', async () => {
    const intent = uuid();
    const first = await post(learner, topic, intent);
    expect(await post(learner, topic, intent)).toEqual(first);
    expect(port.posts.get(first.object_id)).toMatchObject({
      authorId: learner,
      parentId: topic,
      body: 'joined reply',
    });
    expect(
      await codeOf(
        forums.createPost(
          FORUM,
          { content: 'x', parent_post_id: topic, intent_id: uuid() },
          reqOf(learner, []),
        ),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    expect(
      await codeOf(
        forums.createPost(
          FORUM,
          { content: 'new topic', intent_id: uuid() },
          reqOf(learner),
        ),
      ),
    ).toBe('OPERATION.NOT_PERMITTED');
    expect(db.count('lms_discussion_transitions')).toBe(1);
  });

  it('BP-BLUEPRINT-0661-FRESH022-AC-001: Reply to an authorized parent reply and quarantine the parent', async () => {
    const p1 = await post(peer, topic);
    const mine = await post(learner, p1.object_id);
    await moderation.quarantine(
      p1.object_id,
      transition() as never,
      reqOf(moderator),
    );
    const items = (
      await reads.thread(
        { tenantId: TENANT, actorId: learner, organizationIds: [SCHOOL] },
        topic,
        {},
      )
    ).items;
    expect(items.find((i) => i.id === p1.object_id)).toMatchObject({
      state: 'quarantined',
      body: null,
    });
    expect(items.find((i) => i.id === mine.object_id)).toMatchObject({
      state: 'withheld',
      body: null,
    });
    expect(await codeOf(post(learner, p1.object_id))).toBe(
      'LMS.DISCUSSION.PARENT_INVALID',
    );
  });

  it('BP-BLUEPRINT-0661-RETAIN-AC-001: Apply a synthetic approved retention plan', async () => {
    const ordinary = (await post(author, topic)).object_id;
    const held = (await post(author, topic)).object_id;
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
    expect(
      await codeOf(
        curation.execute(
          planId,
          { intent_id: uuid() } as never,
          reqOf(worker, [OTHER_SCHOOL]),
        ),
      ),
    ).toBe('LMS.DISCUSSION.NOT_FOUND');
    const run = await curation.execute(
      planId,
      { intent_id: uuid() } as never,
      reqOf(worker),
    );
    expect(run).toMatchObject({
      plan_id: planId,
      completed: 1,
      excepted: 1,
      remaining: 0,
    });
    expect(port.redacted).toEqual([ordinary]);
    expect(port.posts.has(held)).toBe(true);
  });
});
