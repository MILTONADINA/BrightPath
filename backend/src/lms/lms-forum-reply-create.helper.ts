import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isContributionVisible } from '../common/graph-lms-forum-model-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsForumReplyCreateDto } from './dto/lms-forum-topic.dto';
import {
  COUNTER_BOUND,
  audienceRelationshipVersion,
  intentReused,
  loadActiveForum,
  schoolWhere,
  topicNotFound,
} from './lms-forum-contribution.rows';
import { forumEffectDigest } from './lms-forum-lifecycle.helper';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';
import { parseRichText } from './lms-rich-text.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

export interface LmsReplyStateRow {
  id: string;
  topic_id: string;
  topic_version: number;
  parent_reply_id: string | null;
  current_version: number;
  endorsement_state: string;
  endorsed_version: number | null;
  state_version: number;
}

export function replyStateView(reply: LmsReplyStateRow) {
  return {
    id: reply.id,
    topic_id: reply.topic_id,
    topic_version: reply.topic_version,
    parent_reply_id: reply.parent_reply_id,
    current_version: reply.current_version,
    endorsement_state: reply.endorsement_state,
    endorsed_version: reply.endorsed_version,
    state_version: reply.state_version,
  };
}

/**
 * POST /lms/topics/:topicId/replies (FR-003). The reply binds to the topic's
 * current version; a parent must belong to the same topic and school; a
 * locked topic refuses with TOPIC_LOCKED. The reply-count telemetry is capped
 * at COUNTER_BOUND inside the same transaction.
 */
export async function createTopicReply(
  prisma: PrismaService,
  actor: LmsForumActor,
  topicId: string,
  dto: LmsForumReplyCreateDto,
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
  const { forum, organizationId, roles } = await loadActiveForum(
    prisma,
    actor,
    topic.forum_id,
  );
  if (topic.lock_state === 'locked') {
    throw new DomainException(ErrorCode.TOPIC_LOCKED, 'The topic is locked');
  }
  const scope = { tenant_id: actor.tenantId, organization_id: organizationId };
  if (dto.parent_reply_id) {
    const parent = await prisma.lms_replies.findFirst({
      where: {
        ...scope,
        id: dto.parent_reply_id,
        topic_id: topicId,
        moderation_state: 'visible',
      },
      select: { id: true },
    });
    if (!parent) return topicNotFound();
  }
  const body = parseRichText(dto.body);
  const digest = forumEffectDigest({
    op: 'reply.create',
    topic_id: topicId,
    parent_reply_id: dto.parent_reply_id,
    body,
  });
  const replay = async () => {
    const prior = await prisma.lms_replies.findFirst({
      where: { ...scope, topic_id: topicId, create_intent_id: dto.intent_id },
    });
    if (!prior) return null;
    if (prior.create_effect_digest !== digest) intentReused();
    return replyStateView(prior);
  };
  const existing = await replay();
  if (existing) return existing;
  try {
    const reply = await prisma.$transaction(async (tx) => {
      const created = await tx.lms_replies.create({
        data: {
          ...scope,
          topic_id: topicId,
          topic_version: topic.current_version,
          parent_reply_id: dto.parent_reply_id ?? null,
          created_by: actor.actorId,
          create_intent_id: dto.intent_id,
          create_effect_digest: digest,
        },
      });
      await tx.lms_reply_versions.create({
        data: {
          ...scope,
          reply_id: created.id,
          version: 1,
          operation_id: LMS_OPERATION.forumReplyCreate,
          body: body as unknown as Prisma.InputJsonValue,
          author_id: actor.actorId,
          audience_relationship_version: audienceRelationshipVersion(
            roles,
            forum,
          ),
        },
      });
      await tx.$executeRaw`
        UPDATE lms_topic_counters
        SET reply_count = LEAST(reply_count + 1, ${COUNTER_BOUND}), updated_at = NOW(),
          operation_id = ${LMS_OPERATION.forumReplyCreate}
        WHERE topic_id = ${topicId}::uuid AND tenant_id = ${actor.tenantId}::uuid
          AND organization_id = ${organizationId}::uuid`;
      return created;
    });
    return replyStateView(reply);
  } catch (error) {
    if ((error as { code?: string })?.code !== 'P2002') throw error;
    const raced = await replay();
    if (!raced) throw error;
    return raced;
  }
}
