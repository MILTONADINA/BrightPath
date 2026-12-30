import {
  LMS_FORUM_CAPABILITY,
  type LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  decideEndorsementState,
  decideSafeguardingReveal,
  isContributionVisible,
  type EndorseTransition,
} from '../common/graph-lms-forum-model-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsForumEndorseDto } from './dto/lms-forum-topic.dto';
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
import { replyStateView } from './lms-forum-reply-create.helper';

export type { EndorseTransition };

/**
 * Endorse or revoke the endorsement of one exact reply version (FR-003).
 * Requires the distinct lms.reply.endorse capability; a teacher title alone is
 * refused with CAPABILITY_REQUIRED and no state change.
 */
export async function applyEndorsement(
  prisma: PrismaService,
  grants: LmsForumCapabilityGrants,
  actor: LmsForumActor,
  transition: EndorseTransition,
  replyId: string,
  dto: LmsForumEndorseDto,
) {
  const reply = await prisma.lms_replies.findFirst({
    where: {
      id: replyId,
      tenant_id: actor.tenantId,
      organization_id: schoolWhere(actor),
    },
  });
  if (!reply || !isContributionVisible(reply.moderation_state))
    return topicNotFound();
  const topic = await prisma.lms_topics.findFirst({
    where: {
      id: reply.topic_id,
      tenant_id: actor.tenantId,
      organization_id: reply.organization_id,
    },
    select: { forum_id: true, moderation_state: true },
  });
  if (!topic || !isContributionVisible(topic.moderation_state))
    return topicNotFound();
  const { organizationId, roles } = await loadActiveForum(
    prisma,
    actor,
    topic.forum_id,
  );
  requireCapability(grants, LMS_FORUM_CAPABILITY.REPLY_ENDORSE, roles);
  const digest = forumEffectDigest({
    op: `reply.${transition}`,
    reply_id: replyId,
    reply_version: dto.reply_version,
    base_version: dto.base_version,
    reason: dto.reason,
  });
  const scope = { tenant_id: actor.tenantId, organization_id: organizationId };
  const prior = await prisma.lms_contribution_transitions.findFirst({
    where: { ...scope, topic_id: reply.topic_id, intent_id: dto.intent_id },
    select: { effect_digest: true },
  });
  if (prior) {
    if (prior.effect_digest !== digest) intentReused();
    return replyStateView(reply);
  }
  const state = decideEndorsementState({
    transition,
    endorsement_state: reply.endorsement_state,
    current_version: reply.current_version,
    endorsed_version: reply.endorsed_version,
    requested_reply_version: dto.reply_version,
  });
  if (!state.ok) {
    throw new DomainException(
      ErrorCode.REPLY_TRANSITION_INVALID,
      `Cannot ${transition.replace('_', ' ')} this reply version`,
    );
  }
  const { from, to } = state.value;
  if (reply.state_version !== dto.base_version) versionConflict();
  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.lms_replies.updateMany({
      where: {
        ...scope,
        id: replyId,
        state_version: dto.base_version,
        endorsement_state: from,
      },
      data: {
        endorsement_state: to,
        endorsed_version: to === 'endorsed' ? dto.reply_version : null,
        state_version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    if (res.count !== 1) return null;
    await tx.lms_contribution_transitions.create({
      data: {
        ...scope,
        topic_id: reply.topic_id,
        reply_id: replyId,
        reply_version: dto.reply_version,
        transition,
        from_state: from,
        to_state: to,
        base_version: dto.base_version,
        new_version: dto.base_version + 1,
        reason: dto.reason,
        actor_id: actor.actorId,
        authority: LMS_FORUM_CAPABILITY.REPLY_ENDORSE,
        authority_roles: roles,
        intent_id: dto.intent_id,
        effect_digest: digest,
      },
    });
    return tx.lms_replies.findFirst({ where: { ...scope, id: replyId } });
  });
  return updated ? replyStateView(updated) : versionConflict();
}

/**
 * Safeguarding reports live only in the protected partition
 * (lms_safeguarding_evidence_refs). The reveal behaviour (audit fact, retention,
 * who reviews) is unapproved (LB-07/LB-08), so no route reads it: this guard
 * refuses without the distinct capability and, even with it, the operation
 * stays disabled until the policy is approved.
 */
export function refuseSafeguardingReveal(
  grants: LmsForumCapabilityGrants,
  roles: readonly string[],
): never {
  const verdict = decideSafeguardingReveal(grants, roles);
  if (!verdict.ok && verdict.refusal === 'CAPABILITY_REQUIRED') {
    requireCapability(grants, LMS_FORUM_CAPABILITY.SAFEGUARDING_READ, roles);
  }
  throw new DomainException(
    ErrorCode.CAPABILITY_REQUIRED,
    'Safeguarding report reveal is not enabled',
    { capability: LMS_FORUM_CAPABILITY.SAFEGUARDING_READ, disabled: true },
  );
}
