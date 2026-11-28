import { BadRequestException } from '@nestjs/common';
import {
  LMS_FORUM_CAPABILITY,
  roleHoldsForumCapability,
  type LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import {
  clampForumCounter,
  isContributionVisible,
} from '../common/graph-lms-forum-model-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsForumTopicReadQueryDto } from './dto/lms-forum-topic.dto';
import {
  COUNTER_BOUND,
  VIEW_DEDUPE_MINUTES,
  loadActiveForum,
  schoolWhere,
  topicNotFound,
} from './lms-forum-contribution.rows';
import type { LmsForumActor } from './lms-forum-lifecycle.rows';
import { topicStateView } from './lms-forum-topic-create.helper';
import { replyStateView } from './lms-forum-reply-create.helper';
import { parseRichText, renderRichText } from './lms-rich-text.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

function decodeCursor(cursor?: string): { t: Date; i: string } | null {
  if (!cursor) return null;
  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString(),
    );
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      't' in parsed &&
      'i' in parsed &&
      (typeof parsed.t === 'string' || typeof parsed.t === 'number') &&
      typeof parsed.i === 'string'
    ) {
      const t = new Date(parsed.t);
      if (!Number.isNaN(t.getTime())) return { t, i: parsed.i };
    }
  } catch {
    /* typed refusal below */
  }
  throw new BadRequestException('Invalid cursor');
}

/**
 * Count one view per principal and topic per dedupe window; the counter is
 * capped at COUNTER_BOUND. Telemetry only: nothing reads it to decide access.
 */
async function countView(
  prisma: PrismaService,
  actor: LmsForumActor,
  topicId: string,
  organizationId: string,
) {
  const counted = await prisma.$executeRaw`
    INSERT INTO lms_topic_view_marks
      (tenant_id, organization_id, topic_id, viewer_id, last_counted_at, operation_id)
    VALUES (${actor.tenantId}::uuid, ${organizationId}::uuid, ${topicId}::uuid,
            ${actor.actorId}::uuid, NOW(), ${LMS_OPERATION.forumTopicView})
    ON CONFLICT (topic_id, viewer_id) DO UPDATE
      SET last_counted_at = NOW(), operation_id = EXCLUDED.operation_id
    WHERE lms_topic_view_marks.tenant_id = ${actor.tenantId}::uuid
      AND lms_topic_view_marks.last_counted_at
          < NOW() - make_interval(mins => ${VIEW_DEDUPE_MINUTES})`;
  if (counted !== 1) return;
  await prisma.$executeRaw`
    UPDATE lms_topic_counters
    SET view_count = LEAST(view_count + 1, ${COUNTER_BOUND}), updated_at = NOW(),
        operation_id = ${LMS_OPERATION.forumTopicView}
    WHERE topic_id = ${topicId}::uuid AND tenant_id = ${actor.tenantId}::uuid
      AND organization_id = ${organizationId}::uuid`;
}

/**
 * GET /lms/topics/:topicId (FR-002). Visibility is decided by the caller's
 * current school relationship, the forum's active state and the topic's
 * moderation state, never by a stored audience claim or a counter.
 */
export async function readForumTopic(
  prisma: PrismaService,
  grants: LmsForumCapabilityGrants,
  actor: LmsForumActor,
  topicId: string,
  query: LmsForumTopicReadQueryDto,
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
  const scope = { tenant_id: actor.tenantId, organization_id: organizationId };
  const version = await prisma.lms_topic_versions.findFirst({
    where: { ...scope, topic_id: topicId, version: topic.current_version },
  });
  if (!version) return topicNotFound();
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const cursor = decodeCursor(query.cursor);
  const replies = await prisma.lms_replies.findMany({
    where: {
      ...scope,
      topic_id: topicId,
      moderation_state: 'visible',
      ...(cursor
        ? {
            OR: [
              { created_at: { gt: cursor.t } },
              { created_at: cursor.t, id: { gt: cursor.i } },
            ],
          }
        : {}),
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: limit + 1,
  });
  const page = replies.slice(0, limit);
  const versions = page.length
    ? await prisma.lms_reply_versions.findMany({
        where: {
          ...scope,
          OR: page.map((r) => ({ reply_id: r.id, version: r.current_version })),
        },
        take: page.length,
      })
    : [];
  const bodyOf = new Map(versions.map((v) => [v.reply_id, v]));
  await countView(prisma, actor, topicId, organizationId);
  const counters = await prisma.lms_topic_counters.findFirst({
    where: { ...scope, topic_id: topicId },
    select: { view_count: true, reply_count: true },
  });
  const last = page[page.length - 1];
  const holds = (
    cap: (typeof LMS_FORUM_CAPABILITY)[keyof typeof LMS_FORUM_CAPABILITY],
  ) => roleHoldsForumCapability(grants, cap, roles);
  return {
    ...topicStateView(topic),
    title: version.title,
    body: parseRichText(version.body),
    body_html: renderRichText(version.body),
    author_id: version.author_id,
    created_at: topic.created_at.toISOString(),
    counters: {
      views: clampForumCounter(counters?.view_count),
      replies: clampForumCounter(counters?.reply_count),
    },
    capabilities: {
      can_pin: holds(LMS_FORUM_CAPABILITY.TOPIC_PIN),
      can_lock: holds(LMS_FORUM_CAPABILITY.TOPIC_LOCK),
      can_endorse: holds(LMS_FORUM_CAPABILITY.REPLY_ENDORSE),
    },
    replies: page.flatMap((reply) => {
      const v = bodyOf.get(reply.id);
      if (!v) return [];
      return [
        {
          ...replyStateView(reply),
          author_id: v.author_id,
          body: parseRichText(v.body),
          body_html: renderRichText(v.body),
          created_at: reply.created_at.toISOString(),
        },
      ];
    }),
    next_reply_cursor:
      replies.length > limit && last
        ? Buffer.from(
            JSON.stringify({ t: last.created_at.toISOString(), i: last.id }),
          ).toString('base64url')
        : null,
  };
}
