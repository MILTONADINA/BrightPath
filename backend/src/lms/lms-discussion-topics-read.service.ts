import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  LmsDiscussionForumItemDto,
  LmsDiscussionForumListQueryDto,
  LmsDiscussionForumPageDto,
  LmsDiscussionTopicItemDto,
  LmsDiscussionTopicListQueryDto,
  LmsDiscussionTopicPageDto,
} from './dto/lms-discussion-read.dto';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
} from './lms-discussion-contribution.port';
import {
  LMS_TOPIC_EXCERPT_MAX,
  lmsKeysetBefore,
  lmsNextCursor,
  lmsTopicListState,
  loadLmsLatestCorrections,
  loadLmsTopicListFacts,
} from './lms-discussion-thread-view.helper';
import { LmsDiscussionTransitionEngine } from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  lmsNotFound,
  lmsPageSize,
} from './lms-discussion-unlocking.helper';

type ForumRow = {
  id: string;
  title: string;
  description: string | null;
  is_locked: boolean;
  created_at: Date;
  class_id: string;
  organization_id: string;
};
type TopicRow = {
  id: string;
  forum_id: string;
  author_id: string;
  created_at: Date;
  excerpt: string | null;
};

/**
 * Forum list and topic list of feature 67 (FR-001, US-67.1; OQ-67-P5). Reads
 * the legacy `discussion_forums` / `forum_posts` rows with explicit tenant
 * AND leaf-school predicates on every statement (Prisma bypasses RLS); the
 * school set is exactly where the caller holds lms.discussion.read. Audience
 * is filtered at the server from current class relationships: a forum outside
 * it is never listed and its topic list answers 404 (no existence leak). A
 * draft topic is listed only to its author; a quarantined topic is withheld
 * for everyone (OPEN QUESTION OQ-67-R2: author/moderator list visibility is
 * answered by neither the spec nor BLUEPRINT.md, so denied). Keyset-paged
 * newest first, default 25, at most 100; filtering may shorten a page, and
 * `next_cursor` still advances past every scanned row.
 */
@Injectable()
export class LmsDiscussionTopicsReadService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  forums(
    actor: LmsDiscussionActor,
    query: LmsDiscussionForumListQueryDto,
  ): Promise<LmsDiscussionForumPageDto> {
    const limit = lmsPageSize(query.limit);
    const orgs = [...actor.organizationIds];
    if (orgs.length === 0) {
      return Promise.resolve({ items: [], next_cursor: null });
    }
    return this.engine.run(async (tx) => {
      const rows = await tx.$queryRaw<ForumRow[]>`
        SELECT f.id, f.title, f.description, f.is_locked, f.created_at,
               c.id AS class_id, c.organization_id
        FROM discussion_forums f
        JOIN classes c ON c.id = f.class_id AND c.tenant_id = f.tenant_id
        WHERE f.tenant_id = ${actor.tenantId}::uuid
          AND c.organization_id = ANY(${orgs}::uuid[])
          ${query.class_id ? Prisma.sql`AND c.id = ${query.class_id}::uuid` : Prisma.empty}
          ${lmsKeysetBefore('f', query)}
        ORDER BY f.created_at DESC, f.id DESC
        LIMIT ${limit}`;
      const member = new Map<string, boolean>();
      const items: LmsDiscussionForumItemDto[] = [];
      for (const r of rows) {
        const key = `${r.organization_id}:${r.class_id}`;
        if (!member.has(key)) {
          const inAudience = await this.port.isCurrentAudience(
            tx,
            actor.tenantId,
            r.organization_id,
            r.class_id,
            actor.actorId,
          );
          member.set(key, inAudience);
        }
        if (!member.get(key)) continue;
        items.push({
          id: r.id,
          title: r.title,
          description: r.description,
          class_id: r.class_id,
          created_at: r.created_at.toISOString(),
          forum_locked: r.is_locked,
        });
      }
      return { items, next_cursor: lmsNextCursor(rows, limit) };
    });
  }

  topics(
    actor: LmsDiscussionActor,
    forumId: string,
    query: LmsDiscussionTopicListQueryDto,
  ): Promise<LmsDiscussionTopicPageDto> {
    const limit = lmsPageSize(query.limit);
    return this.engine.run(async (tx) => {
      const forum = await this.port.findForum(
        tx,
        actor.tenantId,
        actor.organizationIds,
        forumId,
      );
      if (!forum) lmsNotFound();
      const member = await this.port.isCurrentAudience(
        tx,
        actor.tenantId,
        forum.organizationId,
        forum.classId,
        actor.actorId,
      );
      if (!member) lmsNotFound();
      const org = forum.organizationId;
      const rows = await tx.$queryRaw<TopicRow[]>`
        SELECT p.id, p.forum_id, p.author_id, p.created_at,
               LEFT(p.content, ${LMS_TOPIC_EXCERPT_MAX}) AS excerpt
        FROM forum_posts p
        JOIN discussion_forums f ON f.id = p.forum_id AND f.tenant_id = p.tenant_id
        JOIN classes c ON c.id = f.class_id AND c.tenant_id = f.tenant_id
        WHERE p.forum_id = ${forum.id}::uuid AND p.tenant_id = ${actor.tenantId}::uuid
          AND p.parent_post_id IS NULL AND c.organization_id = ${org}::uuid
          ${lmsKeysetBefore('p', query)}
        ORDER BY p.created_at DESC, p.id DESC
        LIMIT ${limit}`;
      const ids = rows.map((r) => r.id);
      const facts = await loadLmsTopicListFacts(tx, actor.tenantId, org, ids);
      const corrections = await loadLmsLatestCorrections(
        tx,
        actor.tenantId,
        org,
        ids,
      );
      const items: LmsDiscussionTopicItemDto[] = [];
      for (const r of rows) {
        const s = lmsTopicListState(r.id, facts, forum.forumLocked);
        if (s.quarantined) continue;
        if (!s.published && r.author_id !== actor.actorId) continue;
        const body = corrections.get(r.id)?.body ?? r.excerpt ?? '';
        items.push({
          id: r.id,
          forum_id: r.forum_id,
          author_id: r.author_id,
          created_at: r.created_at.toISOString(),
          excerpt: body.slice(0, LMS_TOPIC_EXCERPT_MAX),
          published: s.published,
          locked: s.locked,
          version: s.version,
        });
      }
      return { items, next_cursor: lmsNextCursor(rows, limit) };
    });
  }
}
