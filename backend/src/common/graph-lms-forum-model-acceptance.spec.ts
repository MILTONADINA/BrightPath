// Clause: INV-VERIFY-003 - every acceptance sentence below is asserted so it can fail.
//
// D5 acceptance for BPB-LMS-FORUM-MODEL (feature 68). Drives the REAL
// lifecycle and topic services (and through them the create, list,
// transition, topic, reply and endorse helpers) over the shared row fixtures.
import { NotFoundException } from '@nestjs/common';
import { LMS_FORUM_CAPABILITY } from './capabilities/lms-forum.capabilities';
import { DomainException } from './errors/domain.exception';
import { ErrorCode } from './errors/error-codes';
import { FORUM_COUNTER_BOUND } from './graph-lms-forum-model-policy-helper';
import { LmsForumLifecycleService } from '../lms/lms-forum-lifecycle.service';
import { LmsForumTopicService } from '../lms/lms-forum-topic.service';
import { forumEffectDigest } from '../lms/lms-forum-lifecycle.helper';
import { forumEffectiveRoles } from '../lms/lms-forum-lifecycle.rows';
import { audienceRelationshipVersion } from '../lms/lms-forum-contribution.rows';
import { refuseSafeguardingReveal } from '../lms/lms-forum-endorse.helper';
import {
  FORUM,
  ME,
  NO_GRANTS,
  OTHER_S,
  REPLY,
  S,
  T,
  TOPIC,
  doc,
  forumRow,
  grantsFor,
  prismaMock,
  replyRow,
  teacher,
  topicRow,
} from '../lms/lms-forum-model-fixtures.spec-helper';

const codeOf = (e: unknown) => (e as DomainException).code;
const CLASS_7A = '44444444-4444-4444-8444-444444444444';
const PARTICIPANT = '13131313-1313-4313-8313-131313131313';
const SECRET = 'secret draft text';

/** Interpolated values of one tagged-template call. */
const valuesOf = (call: unknown[]) => call.slice(1);
const sqlOf = (call: unknown[]) => (call[0] as string[]).join('?');

function withClasses(
  prisma: ReturnType<typeof prismaMock>,
  organizationId: string,
) {
  const out = prisma as ReturnType<typeof prismaMock> & {
    classes: { findFirst: jest.Mock };
  };
  out.classes = {
    findFirst: jest.fn().mockResolvedValue({ organization_id: organizationId }),
  };
  return out;
}

/** Stage one lifecycle transition: forum read, no prior intent, CAS update. */
function stageTransition(
  prisma: ReturnType<typeof prismaMock>,
  from: string,
  version: number,
  to: string,
) {
  prisma.$queryRaw
    .mockResolvedValueOnce([
      forumRow({
        lifecycle_state: from,
        lifecycle_version: version,
        description: SECRET,
      }),
    ])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([
      forumRow({ lifecycle_state: to, lifecycle_version: version + 1 }),
    ]);
}

describe('graph-lms-forum-model acceptance', () => {
  it('BP-BLUEPRINT-0650-AC-001: Create a forum and immediately read it without publication', async () => {
    // Given I created a forum on class 7A with the single valid anchor ...
    const prisma = withClasses(prismaMock(), S);
    const lifecycle = new LmsForumLifecycleService(prisma as any, NO_GRANTS);
    prisma.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        forumRow({
          lifecycle_state: 'draft',
          lifecycle_version: 1,
          created_by: ME,
          class_id: CLASS_7A,
        }),
      ]);
    const created = await lifecycle.createDraft(teacher, {
      title: 'Class 7A',
      class_id: CLASS_7A,
      intent_id: 'intent-d5-0650-create',
    });
    // ... and the forum is a non-active draft with its create transition.
    expect(created.lifecycle_state).toBe('draft');
    expect(created.class_id).toBe(CLASS_7A);
    expect(created.course_offering_id).toBeNull();
    const createTransition = prisma.$executeRaw.mock.calls[0];
    expect(sqlOf(createTransition)).toContain("'create', NULL, 'draft'");
    expect(valuesOf(createTransition)).toEqual(
      expect.arrayContaining([T, S, ME, 'intent-d5-0650-create']),
    );

    // When a participant lists forums, the draft is undiscoverable.
    const participant = { ...teacher, actorId: PARTICIPANT };
    prisma.$queryRaw.mockResolvedValueOnce([]);
    const listed = await lifecycle.list(participant, { limit: 100 });
    expect(listed).toEqual({ items: [], next_cursor: null });
    const listCall =
      prisma.$queryRaw.mock.calls[prisma.$queryRaw.mock.calls.length - 1];
    expect(sqlOf(listCall)).toContain("lifecycle_state = 'active'");
    expect(valuesOf(listCall)).toEqual(
      expect.arrayContaining([T, PARTICIPANT, 101]),
    );

    // ... and reading it by id answers the uniform not-found, never a 403.
    prisma.$queryRaw.mockResolvedValueOnce([
      forumRow({
        lifecycle_state: 'draft',
        created_by: ME,
        description: SECRET,
      }),
    ]);
    const guessed = await lifecycle
      .transition(participant, 'publish', FORUM, {
        base_version: 1,
        reason: 'go',
        intent_id: 'intent-d5-0650-guess',
      })
      .catch((e) => e);
    expect(guessed).toBeInstanceOf(NotFoundException);
    expect(JSON.stringify(guessed.getResponse())).not.toContain(SECRET);

    // When I request activation without the publication capability, it is denied.
    prisma.$queryRaw.mockResolvedValueOnce([
      forumRow({
        lifecycle_state: 'reviewed',
        lifecycle_version: 2,
        created_by: ME,
        description: SECRET,
      }),
    ]);
    const denied = await lifecycle
      .transition(teacher, 'publish', FORUM, {
        base_version: 2,
        reason: 'go',
        intent_id: 'intent-d5-0650-publish',
      })
      .catch((e) => e);
    expect(codeOf(denied)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect(JSON.stringify(denied.getResponse())).not.toContain(SECRET);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);

    // And no anchor, both anchors, or a cross-school anchor is rejected at creation.
    for (const anchors of [
      {},
      { class_id: CLASS_7A, course_offering_id: FORUM },
    ]) {
      const bad = await lifecycle
        .createDraft(teacher, {
          title: 'x',
          intent_id: 'intent-d5-0650-bad',
          ...anchors,
        })
        .catch((e) => e);
      expect(codeOf(bad)).toBe(ErrorCode.FORUM_ANCHOR_INVALID);
    }
    prisma.classes.findFirst.mockResolvedValueOnce({
      organization_id: OTHER_S,
    });
    await expect(
      lifecycle.createDraft(teacher, {
        title: 'x',
        class_id: CLASS_7A,
        intent_id: 'intent-d5-0650-cross',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);

    // Continued: with the review, publish and moderation capabilities every
    // transition stores actor, authority, base version and reason; the time is
    // the database's (no client-supplied instant is ever bound).
    const all = grantsFor(
      LMS_FORUM_CAPABILITY.REVIEW,
      LMS_FORUM_CAPABILITY.PUBLISH,
      LMS_FORUM_CAPABILITY.MANAGE,
    );
    const p2 = prismaMock();
    const moderator = new LmsForumLifecycleService(p2 as any, all);
    const steps = [
      ['suspend', 'active', 3, 'suspended', LMS_FORUM_CAPABILITY.MANAGE],
      ['correct', 'suspended', 4, 'suspended', LMS_FORUM_CAPABILITY.MANAGE],
      ['close', 'suspended', 5, 'closed', LMS_FORUM_CAPABILITY.MANAGE],
      ['supersede', 'closed', 6, 'superseded', LMS_FORUM_CAPABILITY.MANAGE],
    ] as const;
    for (const [op, from, version, to, authority] of steps) {
      stageTransition(p2, from, version, to);
      const out = await moderator.transition(teacher, op, FORUM, {
        base_version: version,
        reason: `reason for ${op}`,
        intent_id: `intent-d5-0650-${op}`,
      });
      expect(out.lifecycle_state).toBe(to);
      expect(out.lifecycle_version).toBe(version + 1);
      const insert =
        p2.$executeRaw.mock.calls[p2.$executeRaw.mock.calls.length - 1];
      expect(sqlOf(insert)).toContain('INSERT INTO lms_forum_transitions');
      expect(sqlOf(insert)).not.toMatch(/occurred_at|created_at/);
      expect(valuesOf(insert)).toEqual(
        expect.arrayContaining([
          T,
          S,
          FORUM,
          op,
          from,
          to,
          version,
          version + 1,
          `reason for ${op}`,
          ME,
          authority,
        ]),
      );
    }
    expect(p2.$executeRaw).toHaveBeenCalledTimes(steps.length);

    // And the replayed suspend returns the existing outcome with no new write.
    const replayDigest = forumEffectDigest({
      operation: 'suspend',
      forum_id: FORUM,
      base_version: 3,
      reason: 'reason for suspend',
    });
    p2.$queryRaw
      .mockResolvedValueOnce([
        forumRow({
          lifecycle_state: 'superseded',
          lifecycle_version: 7,
          description: SECRET,
        }),
      ])
      .mockResolvedValueOnce([{ effect_digest: replayDigest }]);
    const transactionsBefore = p2.$transaction.mock.calls.length;
    const replay = await moderator.transition(teacher, 'suspend', FORUM, {
      base_version: 3,
      reason: 'reason for suspend',
      intent_id: 'intent-d5-0650-suspend',
    });
    expect(replay.lifecycle_version).toBe(7);
    expect(p2.$transaction.mock.calls.length).toBe(transactionsBefore);

    // And the invalid transition from closed is refused without exposing content.
    p2.$queryRaw
      .mockResolvedValueOnce([
        forumRow({
          lifecycle_state: 'closed',
          lifecycle_version: 6,
          description: SECRET,
        }),
      ])
      .mockResolvedValueOnce([]);
    const invalid = await moderator
      .transition(teacher, 'suspend', FORUM, {
        base_version: 6,
        reason: 'again',
        intent_id: 'intent-d5-0650-invalid',
      })
      .catch((e) => e);
    expect(codeOf(invalid)).toBe(ErrorCode.FORUM_TRANSITION_INVALID);
    expect(JSON.stringify(invalid.getResponse())).not.toContain(SECRET);
    expect(p2.$transaction.mock.calls.length).toBe(transactionsBefore);
  });

  it('BP-BLUEPRINT-0651-AC-001: Spoof a topic author audience or use a view count to grant access', async () => {
    // Given a topic in a class 7A forum and a caller who is not a current member.
    const prisma = prismaMock();
    const topics = new LmsForumTopicService(prisma as any, NO_GRANTS);
    const outsider = {
      ...teacher,
      actorId: PARTICIPANT,
      roleScope: { tenantWide: false, organizationIds: [OTHER_S] },
      roleRows: [{ role: 'teacher', organization_id: OTHER_S }],
    };
    // When the topic shows a high view count and I request it directly,
    // access follows my current relationship, not the counter.
    prisma.lms_topics.findFirst.mockResolvedValueOnce(null);
    await expect(topics.readTopic(outsider, TOPIC, {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
    const outsiderWhere = prisma.lms_topics.findFirst.mock.calls[0][0].where;
    expect(outsiderWhere).toEqual({
      id: TOPIC,
      tenant_id: T,
      organization_id: { in: [OTHER_S] },
    });
    expect(prisma.lms_topic_counters.findFirst).not.toHaveBeenCalled();
    // A member is also refused once the topic's explicit moderation state is not visible.
    prisma.lms_topics.findFirst.mockResolvedValueOnce(
      topicRow({ moderation_state: 'quarantined' }),
    );
    await expect(topics.readTopic(teacher, TOPIC, {})).rejects.toBeInstanceOf(
      NotFoundException,
    );

    // When I claim a different audience in the request body, it is ignored:
    // author and audience relationship version come from the server.
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    prisma.lms_topics.findFirst.mockResolvedValueOnce(null);
    prisma.lms_topics.create.mockResolvedValueOnce(topicRow());
    await topics.createTopic(teacher, FORUM, {
      title: 'Question',
      body: doc('What is 2 + 2?'),
      intent_id: 'intent-d5-0651-topic',
      audience: 'class-7b',
      author_id: 'someone-else',
    } as any);
    const version = prisma.lms_topic_versions.create.mock.calls[0][0].data;
    expect(version.author_id).toBe(ME);
    expect(version.audience_relationship_version).toBe(
      audienceRelationshipVersion(
        forumEffectiveRoles(teacher, S),
        forumRow() as any,
      ),
    );
    expect(JSON.stringify(version)).not.toContain('class-7b');
    expect(JSON.stringify(version)).not.toContain('someone-else');

    // And hostile rich text renders inert or is refused before any write.
    const hostile = [
      doc({
        type: 'paragraph',
        content: [{ type: 'text', text: 'x', attrs: { onclick: 'alert(1)' } }],
      }),
      doc({
        type: 'paragraph',
        content: [{ type: 'link', href: 'javascript:alert(1)' }],
      }),
      doc({
        type: 'paragraph',
        content: [{ type: 'text', text: 'x', marks: [{ type: 'link' }] }],
      }),
      { type: 'doc', content: [nest(9)] },
      doc({ type: 'script', content: [] }),
    ];
    for (const body of hostile) {
      const refused = await topics
        .createTopic(teacher, FORUM, {
          title: 'bad',
          body,
          intent_id: 'intent-d5-0651-hostile',
        })
        .catch((e) => e);
      expect(codeOf(refused)).toBe(ErrorCode.RICH_TEXT_INVALID);
    }
    expect(prisma.lms_topics.create).toHaveBeenCalledTimes(1);
    prisma.lms_topics.findFirst.mockResolvedValueOnce(topicRow());
    prisma.lms_topic_versions.findFirst.mockResolvedValueOnce({
      title: 'Question',
      body: doc('<script>alert(1)</script><img src=x onerror=alert(1)>'),
      author_id: ME,
    });
    prisma.lms_topic_counters.findFirst.mockResolvedValueOnce({
      view_count: FORUM_COUNTER_BOUND * 5,
      reply_count: FORUM_COUNTER_BOUND + 1,
    });
    const read = await topics.readTopic(teacher, TOPIC, {});
    expect(read.body_html).not.toMatch(/<script|<img/);
    expect(read.body_html).not.toMatch(/<[a-z]+\s/);
    expect(read.body_html).toContain('&lt;script&gt;');
    // And counters stay within their declared bound under the telemetry purpose.
    expect(read.counters).toEqual({
      views: FORUM_COUNTER_BOUND,
      replies: FORUM_COUNTER_BOUND,
    });
    expect(read.capabilities).toEqual({
      can_pin: false,
      can_lock: false,
      can_endorse: false,
    });

    // And pin/unpin and lock/unlock each need a current scoped capability ...
    for (const op of ['pin', 'lock'] as const) {
      prisma.lms_topics.findFirst.mockResolvedValueOnce(topicRow());
      const refused = await topics
        .topicTransition(teacher, op, TOPIC, {
          base_version: 1,
          reason: 'r',
          intent_id: `intent-d5-0651-${op}`,
        })
        .catch((e) => e);
      expect(codeOf(refused)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    }
    expect(prisma.lms_topics.updateMany).not.toHaveBeenCalled();
    // ... and write an attributable transition when it is held.
    const pinner = new LmsForumTopicService(
      prisma as any,
      grantsFor(LMS_FORUM_CAPABILITY.TOPIC_PIN),
    );
    prisma.lms_topics.findFirst
      .mockResolvedValueOnce(topicRow())
      .mockResolvedValueOnce(
        topicRow({ pin_state: 'pinned', state_version: 2 }),
      );
    prisma.lms_contribution_transitions.findFirst.mockResolvedValueOnce(null);
    prisma.lms_topics.updateMany.mockResolvedValueOnce({ count: 1 });
    const pinned = await pinner.topicTransition(teacher, 'pin', TOPIC, {
      base_version: 1,
      reason: 'important',
      intent_id: 'intent-d5-0651-pin-ok',
    });
    expect(pinned.pin_state).toBe('pinned');
    expect(
      prisma.lms_contribution_transitions.create.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        tenant_id: T,
        organization_id: S,
        topic_id: TOPIC,
        transition: 'pin',
        from_state: 'unpinned',
        to_state: 'pinned',
        base_version: 1,
        reason: 'important',
        actor_id: ME,
        authority: LMS_FORUM_CAPABILITY.TOPIC_PIN,
      }),
    );
    // Holding pin never confers lock.
    prisma.lms_topics.findFirst.mockResolvedValueOnce(topicRow());
    const noLock = await pinner
      .topicTransition(teacher, 'lock', TOPIC, {
        base_version: 1,
        reason: 'r',
        intent_id: 'intent-d5-0651-lock-2',
      })
      .catch((e) => e);
    expect(codeOf(noLock)).toBe(ErrorCode.CAPABILITY_REQUIRED);
  });

  it('BP-BLUEPRINT-0652-AC-001: Use a teacher title to endorse an answer or reveal a safeguarding report', async () => {
    // Given I hold the teacher title but neither the endorse nor the safeguarding capability.
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValue([forumRow()]);
    const titleOnly = new LmsForumTopicService(prisma as any, NO_GRANTS);
    const roles = forumEffectiveRoles(teacher, S);
    expect(roles).toContain('teacher');

    // When I endorse an answer, it is denied with a typed error and no state change.
    prisma.lms_replies.findFirst.mockResolvedValueOnce(replyRow());
    prisma.lms_topics.findFirst.mockResolvedValueOnce({
      forum_id: FORUM,
      moderation_state: 'visible',
    });
    const endorse = await titleOnly
      .endorsement(teacher, 'endorse', REPLY, {
        reply_version: 1,
        base_version: 1,
        reason: 'good answer',
        intent_id: 'intent-d5-0652-endorse',
      })
      .catch((e) => e);
    expect(codeOf(endorse)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect((endorse as DomainException).details).toEqual({
      capability: LMS_FORUM_CAPABILITY.REPLY_ENDORSE,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.lms_replies.updateMany).not.toHaveBeenCalled();
    expect(prisma.lms_contribution_transitions.create).not.toHaveBeenCalled();

    // And requesting the safeguarding report is denied with a typed error.
    let reveal: unknown;
    try {
      refuseSafeguardingReveal(NO_GRANTS, roles);
    } catch (e) {
      reveal = e;
    }
    expect(codeOf(reveal)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    expect((reveal as DomainException).details).toEqual({
      capability: LMS_FORUM_CAPABILITY.SAFEGUARDING_READ,
    });

    // And with the distinct current capability the endorsement is recorded
    // for the exact reply version.
    const endorser = new LmsForumTopicService(
      prisma as any,
      grantsFor(LMS_FORUM_CAPABILITY.REPLY_ENDORSE),
    );
    prisma.lms_replies.findFirst
      .mockResolvedValueOnce(replyRow({ current_version: 2 }))
      .mockResolvedValueOnce(
        replyRow({
          current_version: 2,
          endorsement_state: 'endorsed',
          endorsed_version: 2,
          state_version: 2,
        }),
      );
    prisma.lms_topics.findFirst.mockResolvedValueOnce({
      forum_id: FORUM,
      moderation_state: 'visible',
    });
    prisma.lms_contribution_transitions.findFirst.mockResolvedValueOnce(null);
    prisma.lms_replies.updateMany.mockResolvedValueOnce({ count: 1 });
    const endorsed = await endorser.endorsement(teacher, 'endorse', REPLY, {
      reply_version: 2,
      base_version: 1,
      reason: 'correct and complete',
      intent_id: 'intent-d5-0652-endorse-ok',
    });
    expect(endorsed).toEqual(
      expect.objectContaining({
        endorsement_state: 'endorsed',
        endorsed_version: 2,
      }),
    );
    expect(prisma.lms_replies.updateMany.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          organization_id: S,
          id: REPLY,
          state_version: 1,
        }),
        data: expect.objectContaining({
          endorsement_state: 'endorsed',
          endorsed_version: 2,
        }),
      }),
    );
    expect(
      prisma.lms_contribution_transitions.create.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        reply_id: REPLY,
        reply_version: 2,
        transition: 'endorse',
        actor_id: ME,
        authority: LMS_FORUM_CAPABILITY.REPLY_ENDORSE,
      }),
    );
    // A stale reply version is refused even with the capability.
    prisma.lms_replies.findFirst.mockResolvedValueOnce(
      replyRow({ current_version: 3 }),
    );
    prisma.lms_topics.findFirst.mockResolvedValueOnce({
      forum_id: FORUM,
      moderation_state: 'visible',
    });
    prisma.lms_contribution_transitions.findFirst.mockResolvedValueOnce(null);
    const stale = await endorser
      .endorsement(teacher, 'endorse', REPLY, {
        reply_version: 2,
        base_version: 1,
        reason: 'old version',
        intent_id: 'intent-d5-0652-stale',
      })
      .catch((e) => e);
    expect(codeOf(stale)).toBe(ErrorCode.REPLY_TRANSITION_INVALID);

    // And the safeguarding report is readable only through the protected
    // partition: endorse never confers it, and even the distinct capability
    // keeps the reveal disabled until LB-07/LB-08 approve its audit, retention
    // and reviewer policy (open question O-68-SAFEGUARDING-REVEAL).
    for (const grants of [
      grantsFor(LMS_FORUM_CAPABILITY.REPLY_ENDORSE),
      grantsFor(LMS_FORUM_CAPABILITY.SAFEGUARDING_READ),
    ]) {
      let err: unknown;
      try {
        refuseSafeguardingReveal(grants, roles);
      } catch (e) {
        err = e;
      }
      expect(codeOf(err)).toBe(ErrorCode.CAPABILITY_REQUIRED);
    }
    let disabled: unknown;
    try {
      refuseSafeguardingReveal(
        grantsFor(LMS_FORUM_CAPABILITY.SAFEGUARDING_READ),
        roles,
      );
    } catch (e) {
      disabled = e;
    }
    expect((disabled as DomainException).details).toEqual(
      expect.objectContaining({ disabled: true }),
    );
  });
});

/** A paragraph nested `depth` list levels deep (exceeds the depth bound at 9). */
function nest(depth: number): unknown {
  let node: unknown = {
    type: 'paragraph',
    content: [{ type: 'text', text: 'deep' }],
  };
  for (let i = 0; i < depth; i += 1) {
    node = {
      type: 'bullet_list',
      content: [{ type: 'list_item', content: [node] }],
    };
  }
  return node;
}
