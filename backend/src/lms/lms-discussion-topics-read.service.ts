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
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import {
  LMS_TOPIC_EXCERPT_MAX,
  lmsKeysetBefore,
  lmsNextCursor,
  lmsTopicListState,
  lmsViewerCapabilities,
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
  course_id: string | null;
  course_title: string | null;
};
type TopicRow = {
  id: string;
  forum_id: string;
  author_id: string;
  created_at: Date;
  excerpt: string | null;
};

/**
 * Forum and topic lists (FR-001, US-67.1). Tenant and leaf-school predicates
 * on every raw read (Prisma bypasses RLS). Audience is the current class
 * relationship: an out-of-audience forum is omitted and its topic list is 404.
 * Drafts are listed only to their author; quarantined topics are withheld
 * (OQ-67-R2: author/moderator list visibility is unspecified, so denied).
 * Keyset, newest first, at most 100. `course_id` and `viewer_capabilities`
 * are on every forum item (OQ-67-P7, OQ-67-P8); capabilities deny by default.
 */
@Injectable()
export class LmsDiscussionTopicsReadService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
    /** Deny-all until OWNER-GRANT-001 names a grant source. */
    private readonly capability: LmsDiscussionCapabilityService = new LmsDiscussionCapabilityService(),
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
               f.course_id, co.course_name AS course_title,
               c.id AS class_id, c.organization_id
        FROM discussion_forums f
        JOIN classes c ON c.id = f.class_id AND c.tenant_id = f.tenant_id
        LEFT JOIN courses co
          ON co.id = f.course_id AND co.tenant_id = f.tenant_id
        WHERE f.tenant_id = ${actor.tenantId}::uuid
          AND c.organization_id = ANY(${orgs}::uuid[])
          ${query.class_id ? Prisma.sql`AND c.id = ${query.class_id}::uuid` : Prisma.empty}
          ${lmsKeysetBefore('f', query)}
        ORDER BY f.created_at DESC, f.id DESC
        LIMIT ${limit}`;
      const member = new Map<string, boolean>();
      const caps = new Map<string, string[]>();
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
        if (!caps.has(r.organization_id)) {
          caps.set(
            r.organization_id,
            await lmsViewerCapabilities(
              this.capability,
              actor.tenantId,
              r.organization_id,
              actor.actorId,
            ),
          );
        }
        items.push({
          id: r.id,
          title: r.title,
          description: r.description,
          class_id: r.class_id,
          created_at: r.created_at.toISOString(),
          forum_locked: r.is_locked,
          course_id: r.course_id ?? null,
          course_title: r.course_title ?? null,
          viewer_capabilities: caps.get(r.organization_id) ?? [],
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
