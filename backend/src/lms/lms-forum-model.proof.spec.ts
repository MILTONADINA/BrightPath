import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LMS_FORUM_CAPABILITY } from '../common/capabilities/lms-forum.capabilities';
import {
  FORUM,
  ME,
  NO_GRANTS,
  REPLY,
  TOPIC,
  doc,
  forumRow,
  grantsFor,
  prismaMock,
  replyRow,
  teacher,
  topicRow,
} from './lms-forum-model-fixtures.spec-helper';
import { applyForumTransition } from './lms-forum-transition.helper';
import { listLmsForums } from './lms-forum-list.helper';
import { createForumTopic } from './lms-forum-topic-create.helper';
import { readForumTopic } from './lms-forum-topic-read.helper';
import { applyTopicTransition } from './lms-forum-topic-transition.helper';
import {
  applyEndorsement,
  refuseSafeguardingReveal,
} from './lms-forum-endorse.helper';
import { FORUM_COUNTER_BOUND } from '../common/graph-lms-forum-model-policy-helper';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';

const codeOf = (e: unknown) => (e as DomainException).code;
const C = LMS_FORUM_CAPABILITY;
const forumPrisma = () => {
  const p = prismaMock();
  (p as any).$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
    fn(p),
  );
  return p;
};

describe('BP-BLUEPRINT-0650-001 FR-001 forum lifecycle provenance, replay and draft secrecy', () => {
  it('BP-BLUEPRINT-0650-001 FR-001: a participant without draft-read cannot discover, read-transition or activate a draft', async () => {
    const prisma = forumPrisma();
    prisma.$queryRaw.mockResolvedValue([]);
    await listLmsForums(prisma as any, NO_GRANTS, teacher, {} as any);
    const values = prisma.$queryRaw.mock.calls[0].slice(1);
    // draft-read school list is empty and tenant-wide drafts are off
    expect(values).toEqual(expect.arrayContaining([[], false]));
    // someone else's draft: activation answers the uniform 404, not a capability hint
    prisma.$queryRaw.mockResolvedValueOnce([
      forumRow({ lifecycle_state: 'reviewed' }),
    ]);
    await expect(
      applyForumTransition(
        prisma as any,
        NO_GRANTS,
        teacher,
        'publish',
        FORUM,
        {
          base_version: 3,
          reason: 'go',
          intent_id: 'intent-5001',
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    // author of the draft without the publish capability: denied, nothing written
    prisma.$queryRaw.mockResolvedValueOnce([
      forumRow({ lifecycle_state: 'reviewed', created_by: ME }),
    ]);
    const err = await applyForumTransition(
      prisma as any,
      NO_GRANTS,
      teacher,
      'publish',
      FORUM,
      {
        base_version: 3,
        reason: 'go',
        intent_id: 'intent-5002',
      },
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0650-001 FR-001: suspend, close, supersede and correct each persist actor, authority, base version, reason', async () => {
    const grants = grantsFor(C.MANAGE);
    const plan = [
      ['suspend', 'active', 'suspended'],
      ['close', 'suspended', 'closed'],
      ['supersede', 'closed', 'superseded'],
      ['correct', 'active', 'active'],
    ] as const;
    for (const [transition, from, to] of plan) {
      const prisma = forumPrisma();
      prisma.$queryRaw
        .mockResolvedValueOnce([
          forumRow({ lifecycle_state: from, lifecycle_version: 7 }),
        ])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          forumRow({ lifecycle_state: to, lifecycle_version: 8 }),
        ]);
      prisma.$executeRaw.mockResolvedValue(1);
      const out = await applyForumTransition(
        prisma as any,
        grants,
        teacher,
        transition,
        FORUM,
        {
          base_version: 7,
          reason: `why ${transition}`,
          intent_id: `intent-${transition}`,
        },
      );
      expect(out.lifecycle_state).toBe(to);
      expect(out.lifecycle_version).toBe(8);
      const call = prisma.$executeRaw.mock.calls[0];
      expect(call.slice(1)).toEqual(
        expect.arrayContaining([
          transition,
          from,
          to,
          7,
          8,
          `why ${transition}`,
          ME,
          C.MANAGE,
        ]),
      );
      expect(out).not.toHaveProperty('reason');
      expect(out).not.toHaveProperty('body');
    }
  });

  it('BP-BLUEPRINT-0650-001 FR-001: a replayed suspend returns the existing outcome without a second write and a changed replay is refused', async () => {
    const prisma = forumPrisma();
    const dto = {
      base_version: 7,
      reason: 'conduct',
      intent_id: 'intent-replay',
    };
    const first = forumPrisma();
    first.$queryRaw
      .mockResolvedValueOnce([
        forumRow({ lifecycle_state: 'active', lifecycle_version: 7 }),
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        forumRow({ lifecycle_state: 'suspended', lifecycle_version: 8 }),
      ]);
    await applyForumTransition(
      first as any,
      grantsFor(C.MANAGE),
      teacher,
      'suspend',
      FORUM,
      dto,
    );
    // capture the digest the real code bound to the intent on first apply
    const digest = first.$executeRaw.mock.calls[0]
      .slice(1)
      .find((v: unknown) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v));
    expect(digest).toBeDefined();
    prisma.$queryRaw
      .mockResolvedValueOnce([
        forumRow({ lifecycle_state: 'suspended', lifecycle_version: 8 }),
      ])
      .mockResolvedValueOnce([{ effect_digest: digest }]);
    const replay = await applyForumTransition(
      prisma as any,
      grantsFor(C.MANAGE),
      teacher,
      'suspend',
      FORUM,
      dto,
    );
    expect(replay.lifecycle_state).toBe('suspended');
    expect(prisma.$transaction).not.toHaveBeenCalled();
    prisma.$queryRaw
      .mockResolvedValueOnce([
        forumRow({ lifecycle_state: 'suspended', lifecycle_version: 8 }),
      ])
      .mockResolvedValueOnce([{ effect_digest: digest }]);
    const err = await applyForumTransition(
      prisma as any,
      grantsFor(C.MANAGE),
      teacher,
      'suspend',
      FORUM,
      {
        ...dto,
        reason: 'a different reason',
      },
    ).catch((e) => e);
    expect(codeOf(err)).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
  });

  it('BP-BLUEPRINT-0650-001 FR-001: an invalid transition from closed is refused with no write', async () => {
    const prisma = forumPrisma();
    prisma.$queryRaw
      .mockResolvedValueOnce([
        forumRow({ lifecycle_state: 'closed', lifecycle_version: 9 }),
      ])
      .mockResolvedValueOnce([]);
    const err = await applyForumTransition(
      prisma as any,
      grantsFor(C.MANAGE),
      teacher,
      'suspend',
      FORUM,
      {
        base_version: 9,
        reason: 'again',
        intent_id: 'intent-5004',
      },
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.FORUM_TRANSITION_INVALID);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0651-001 FR-002 topic author/audience binding, counters and attributable pin', () => {
  it('BP-BLUEPRINT-0651-001 FR-002: a claimed author or audience in the request never changes the bound author or audience version', async () => {
    const bound = async (claims: Record<string, unknown>) => {
      const prisma = forumPrisma();
      prisma.$queryRaw.mockResolvedValue([forumRow()]);
      prisma.lms_topics.findFirst.mockResolvedValue(null);
      prisma.lms_topics.create.mockResolvedValue(topicRow());
      await createForumTopic(prisma as any, teacher, FORUM, {
        title: 'Q',
        body: doc('x'),
        intent_id: 'intent-6001',
        ...claims,
      } as any);
      return prisma.lms_topic_versions.create.mock.calls[0][0].data;
    };
    const honest = await bound({});
    const spoofed = await bound({
      author_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
      audience: { class_id: 'class-other' },
      audience_relationship_version: 'rel-sha256:fake',
      view_count: 99999,
    });
    expect(spoofed.author_id).toBe(ME);
    expect(spoofed.audience_relationship_version).toBe(
      honest.audience_relationship_version,
    );
    expect(spoofed.audience_relationship_version).not.toContain('fake');
  });

  it('BP-BLUEPRINT-0651-001 FR-002: a high view count grants nothing and a hidden topic stays 404', async () => {
    const prisma = forumPrisma();
    prisma.lms_topics.findFirst.mockResolvedValue(
      topicRow({ moderation_state: 'hidden' }),
    );
    prisma.lms_topic_counters.findFirst.mockResolvedValue({
      view_count: 5_000_000,
      reply_count: 1,
    });
    await expect(
      readForumTopic(prisma as any, NO_GRANTS, teacher, TOPIC, {} as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.lms_topic_counters.findFirst).not.toHaveBeenCalled();
    // an actor whose school list is another school is scoped out in the query itself
    const outsider: LmsForumActor = {
      ...teacher,
      roleScope: {
        tenantWide: false,
        organizationIds: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
      },
    };
    prisma.lms_topics.findFirst.mockResolvedValue(null);
    await expect(
      readForumTopic(prisma as any, NO_GRANTS, outsider, TOPIC, {} as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.lms_topics.findFirst.mock.calls[1][0].where.organization_id,
    ).toEqual({
      in: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    });
  });

  it('BP-BLUEPRINT-0651-001 FR-002: view and reply counters returned to readers are bounded telemetry', async () => {
    const prisma = forumPrisma();
    prisma.lms_topics.findFirst.mockResolvedValue(topicRow());
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_topic_versions.findFirst.mockResolvedValue({
      title: 'T',
      body: doc('<script>x</script>'),
      author_id: ME,
    });
    prisma.lms_topic_counters.findFirst.mockResolvedValue({
      view_count: FORUM_COUNTER_BOUND * 9,
      reply_count: -4,
    });
    const out = await readForumTopic(
      prisma as any,
      NO_GRANTS,
      teacher,
      TOPIC,
      {} as any,
    );
    expect(out.counters).toEqual({ views: FORUM_COUNTER_BOUND, replies: 0 });
    expect(out.body_html).not.toMatch(/<script/);
    expect(out.capabilities).toEqual({
      can_pin: false,
      can_lock: false,
      can_endorse: false,
    });
  });

  it('BP-BLUEPRINT-0651-001 FR-002: pin writes an attributable transition and unpin of an unpinned topic is refused', async () => {
    const pinGrants = grantsFor(C.TOPIC_PIN);
    const prisma = forumPrisma();
    prisma.lms_topics.findFirst
      .mockResolvedValueOnce(topicRow())
      .mockResolvedValueOnce(
        topicRow({ pin_state: 'pinned', state_version: 2 }),
      );
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_contribution_transitions.findFirst.mockResolvedValue(null);
    prisma.lms_topics.updateMany.mockResolvedValue({ count: 1 });
    const dto = {
      reason: 'exam notice',
      intent_id: 'intent-6004',
      base_version: 1,
    };
    const out = await applyTopicTransition(
      prisma as any,
      pinGrants,
      teacher,
      'pin',
      TOPIC,
      dto,
    );
    expect(out.pin_state).toBe('pinned');
    expect(
      prisma.lms_contribution_transitions.create.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        transition: 'pin',
        actor_id: ME,
        authority: C.TOPIC_PIN,
        reason: 'exam notice',
        base_version: 1,
      }),
    );
    const p2 = forumPrisma();
    p2.lms_topics.findFirst.mockResolvedValue(topicRow());
    p2.$queryRaw.mockResolvedValue([forumRow()]);
    p2.lms_contribution_transitions.findFirst.mockResolvedValue(null);
    const err = await applyTopicTransition(
      p2 as any,
      pinGrants,
      teacher,
      'unpin',
      TOPIC,
      {
        ...dto,
        intent_id: 'intent-6005',
      },
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.TOPIC_TRANSITION_INVALID);
    expect(p2.lms_topics.updateMany).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0652-001 FR-003 endorsement and safeguarding need distinct capabilities, not a title', () => {
  const dto = {
    reply_version: 1,
    base_version: 1,
    reason: 'good',
    intent_id: 'intent-7001',
  };

  it('BP-BLUEPRINT-0652-001 FR-003: a teacher title without the endorse capability is refused with no state change', async () => {
    const prisma = forumPrisma();
    prisma.lms_replies.findFirst.mockResolvedValue(replyRow());
    prisma.lms_topics.findFirst.mockResolvedValue({
      forum_id: FORUM,
      moderation_state: 'visible',
    });
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    const err = await applyEndorsement(
      prisma as any,
      NO_GRANTS,
      teacher,
      'endorse',
      REPLY,
      dto,
    ).catch((e) => e);
    expect(codeOf(err)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.lms_replies.updateMany).not.toHaveBeenCalled();
    // holding the safeguarding capability does not confer endorsement either
    const err2 = await applyEndorsement(
      prisma as any,
      grantsFor(C.SAFEGUARDING_READ),
      teacher,
      'endorse',
      REPLY,
      dto,
    ).catch((e) => e);
    expect(codeOf(err2)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(prisma.lms_replies.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0652-001 FR-003: the safeguarding report is denied to a teacher title, to an endorse-only holder, and stays disabled even with its own capability', () => {
    const typed = (grants: ReturnType<typeof grantsFor>) => {
      try {
        refuseSafeguardingReveal(grants, ['teacher']);
      } catch (e) {
        return e as DomainException;
      }
      throw new Error('safeguarding reveal must always refuse');
    };
    const noCap = typed(NO_GRANTS);
    expect(noCap.code).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(JSON.stringify(noCap.getResponse())).not.toContain('disabled');
    const endorseOnly = typed(grantsFor(C.REPLY_ENDORSE));
    expect(endorseOnly.code).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(JSON.stringify(endorseOnly.getResponse())).not.toContain('disabled');
    // dormant until LB-07/LB-08 approve the reveal policy: refused, flagged disabled
    const held = typed(grantsFor(C.SAFEGUARDING_READ));
    expect(JSON.stringify(held.getResponse())).toContain('disabled');
  });

  it('BP-BLUEPRINT-0652-001 FR-003: moderation, safeguarding, appeal and endorsement are distinct states on a reply', async () => {
    const row = replyRow();
    expect(row).toEqual(
      expect.objectContaining({
        moderation_state: 'visible',
        safeguarding_state: 'none',
        appeal_state: 'none',
        endorsement_state: 'none',
      }),
    );
    const prisma = forumPrisma();
    prisma.lms_replies.findFirst.mockResolvedValueOnce(
      replyRow({ moderation_state: 'hidden', safeguarding_state: 'reported' }),
    );
    // a reply whose moderation state is not visible is not endorsable even by the capability holder
    const err = await applyEndorsement(
      prisma as any,
      grantsFor(C.REPLY_ENDORSE),
      teacher,
      'endorse',
      REPLY,
      dto,
    ).catch((e) => e);
    expect(err).toBeInstanceOf(NotFoundException);
    expect(prisma.lms_replies.updateMany).not.toHaveBeenCalled();
  });
});
