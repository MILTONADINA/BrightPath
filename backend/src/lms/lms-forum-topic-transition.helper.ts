import {
  LMS_FORUM_CAPABILITY,
  type LmsForumCapability,
  type LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isContributionVisible } from '../common/graph-lms-forum-model-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsForumContributionTransitionDto } from './dto/lms-forum-topic.dto';
import {
  intentReused,
  loadActiveForum,
  requireCapability,
  schoolWhere,
  topicNotFound,
  versionConflict,
} from './lms-forum-contribution.rows';
import { forumEffectDigest } from './lms-forum-lifecycle.helper';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';
import { topicStateView } from './lms-forum-topic-create.helper';

export const TOPIC_TRANSITIONS = ['pin', 'unpin', 'lock', 'unlock'] as const;
export type TopicTransition = (typeof TOPIC_TRANSITIONS)[number];

interface TopicTransitionRule {
  capability: LmsForumCapability;
  field: 'pin_state' | 'lock_state';
  from: string;
  to: string;
}

/** pin/unpin and lock/unlock: distinct capabilities, never a title. */
export const TOPIC_TRANSITION_RULES: Record<
  TopicTransition,
  TopicTransitionRule
> = {
  pin: {
    capability: LMS_FORUM_CAPABILITY.TOPIC_PIN,
    field: 'pin_state',
    from: 'unpinned',
    to: 'pinned',
  },
  unpin: {
    capability: LMS_FORUM_CAPABILITY.TOPIC_PIN,
    field: 'pin_state',
    from: 'pinned',
    to: 'unpinned',
  },
  lock: {
    capability: LMS_FORUM_CAPABILITY.TOPIC_LOCK,
    field: 'lock_state',
    from: 'open',
    to: 'locked',
  },
  unlock: {
    capability: LMS_FORUM_CAPABILITY.TOPIC_LOCK,
    field: 'lock_state',
    from: 'locked',
    to: 'open',
  },
};

/**
 * Apply one attributable topic moderation transition. Order: scope (404) ->
 * active forum -> capability (403) -> replay -> state (409) -> base version
 * (409) -> compare-and-set write plus its append-only transition row.
 */
export async function applyTopicTransition(
  prisma: PrismaService,
  grants: LmsForumCapabilityGrants,
  actor: LmsForumActor,
  transition: TopicTransition,
  topicId: string,
  dto: LmsForumContributionTransitionDto,
) {
  const topic = await prisma.lms_topics.findFirst({
    where: {
      id: topicId,
      tenant_id: actor.tenantId,
      organization_id: schoolWhere(actor),
    },
  });
  if (!topic || !isContributionVisible(topic.moderation_state))
    return topicNotFound();
  const { organizationId, roles } = await loadActiveForum(
    prisma,
    actor,
    topic.forum_id,
  );
  const rule = TOPIC_TRANSITION_RULES[transition];
  requireCapability(grants, rule.capability, roles);
  const digest = forumEffectDigest({
    op: `topic.${transition}`,
    topic_id: topicId,
    base_version: dto.base_version,
    reason: dto.reason,
  });
  const prior = await prisma.lms_contribution_transitions.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: organizationId,
      topic_id: topicId,
      intent_id: dto.intent_id,
    },
    select: { effect_digest: true },
  });
  if (prior) {
    if (prior.effect_digest !== digest) intentReused();
    return topicStateView(topic);
  }
  if (topic[rule.field] !== rule.from) {
    throw new DomainException(
      ErrorCode.TOPIC_TRANSITION_INVALID,
      `Cannot ${transition} a topic in this state`,
    );
  }
  if (topic.state_version !== dto.base_version) versionConflict();
  const scope = { tenant_id: actor.tenantId, organization_id: organizationId };
  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.lms_topics.updateMany({
      where: {
        ...scope,
        id: topicId,
        state_version: dto.base_version,
        [rule.field]: rule.from,
      },
      data: {
        [rule.field]: rule.to,
        state_version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    if (res.count !== 1) return null;
    await tx.lms_contribution_transitions.create({
      data: {
        ...scope,
        topic_id: topicId,
        transition,
        from_state: rule.from,
        to_state: rule.to,
        base_version: dto.base_version,
        new_version: dto.base_version + 1,
        reason: dto.reason,
        actor_id: actor.actorId,
        authority: rule.capability,
        authority_roles: roles,
        intent_id: dto.intent_id,
        effect_digest: digest,
      },
    });
    return tx.lms_topics.findFirst({ where: { ...scope, id: topicId } });
  });
  return updated ? topicStateView(updated) : versionConflict();
}
