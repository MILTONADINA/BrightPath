import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsForumTopicCreateDto } from './dto/lms-forum-topic.dto';
import {
  audienceRelationshipVersion,
  intentReused,
  loadActiveForum,
} from './lms-forum-contribution.rows';
import { forumEffectDigest } from './lms-forum-lifecycle.helper';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';
import { parseRichText } from './lms-rich-text.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

export interface LmsTopicRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  forum_id: string;
  created_by: string;
  current_version: number;
  pin_state: string;
  lock_state: string;
  moderation_state: string;
  state_version: number;
  create_effect_digest: string;
  created_at: Date;
}

export function topicStateView(topic: LmsTopicRow) {
  return {
    id: topic.id,
    forum_id: topic.forum_id,
    current_version: topic.current_version,
    pin_state: topic.pin_state,
    lock_state: topic.lock_state,
    state_version: topic.state_version,
  };
}

/**
 * POST /lms/forums/:forumId/topics (FR-002). The forum must be active and in
 * the caller's school; the body passes the safe rich-text parser; author and
 * audience relationship version come from the server, never the request.
 * Version 1, its counters row and the topic are written in one transaction.
 */
export async function createForumTopic(
  prisma: PrismaService,
  actor: LmsForumActor,
  forumId: string,
  dto: LmsForumTopicCreateDto,
) {
  const { forum, organizationId, roles } = await loadActiveForum(
    prisma,
    actor,
    forumId,
  );
  const body = parseRichText(dto.body);
  const digest = forumEffectDigest({
    op: 'topic.create',
    forum_id: forumId,
    title: dto.title,
    body,
  });
  const where = {
    tenant_id: actor.tenantId,
    organization_id: organizationId,
    forum_id: forumId,
    create_intent_id: dto.intent_id,
  };
  const replay = async () => {
    const prior = await prisma.lms_topics.findFirst({ where });
    if (!prior) return null;
    if (prior.create_effect_digest !== digest) intentReused();
    return topicStateView(prior);
  };
  const existing = await replay();
  if (existing) return existing;
  try {
    const topic = await prisma.$transaction(async (tx) => {
      const created = await tx.lms_topics.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          forum_id: forumId,
          created_by: actor.actorId,
          create_intent_id: dto.intent_id,
          create_effect_digest: digest,
        },
      });
      await tx.lms_topic_versions.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          topic_id: created.id,
          version: 1,
          operation_id: LMS_OPERATION.forumTopicCreate,
          title: dto.title,
          body: body as unknown as Prisma.InputJsonValue,
          author_id: actor.actorId,
          audience_relationship_version: audienceRelationshipVersion(
            roles,
            forum,
          ),
        },
      });
      await tx.lms_topic_counters.create({
        data: {
          topic_id: created.id,
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          operation_id: LMS_OPERATION.forumTopicCreate,
        },
      });
      return created;
    });
    return topicStateView(topic);
  } catch (error) {
    if ((error as { code?: string })?.code !== 'P2002') throw error;
    const raced = await replay();
    if (!raced) throw error;
    return raced;
  }
}
