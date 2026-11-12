import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  LmsContributionRef,
  LmsDiscussionContributionPort,
  LmsForumRef,
  LmsNewContribution,
  LmsTx,
} from './lms-discussion-contribution.port';

/** Thread depth guard for the root walk (recommended nesting is 8). */
const MAX_THREAD_DEPTH = 64;
/** Upper bound on one class audience snapshot. */
const MAX_AUDIENCE = 5000;
const REDACTED = '[removed under an approved retention plan]';

type Row = {
  id: string;
  forum_id: string;
  topic_id: string;
  parent_post_id: string | null;
  author_id: string;
  organization_id: string;
  class_id: string;
  is_locked: boolean;
  created_at: Date;
  content?: string;
};

function toRef(r: Row): LmsContributionRef {
  return {
    id: r.id,
    forumId: r.forum_id,
    topicId: r.topic_id,
    parentId: r.parent_post_id,
    authorId: r.author_id,
    organizationId: r.organization_id,
    classId: r.class_id,
    forumLocked: r.is_locked,
    createdAt: r.created_at,
  };
}

/**
 * Feature-67 adapter over the legacy `discussion_forums` / `forum_posts`
 * tables (baseline migration, not modelled in schema.prisma). The leaf school
 * of a forum is its class's `organization_id`; a forum with no class has no
 * school and is never resolved (a NULL school is never a wildcard). Every
 * query carries the tenant and the school set explicitly, because Prisma runs
 * as service_role and bypasses RLS.
 */
@Injectable()
export class LmsDiscussionLegacyContributionAdapter implements LmsDiscussionContributionPort {
  async findForum(
    tx: LmsTx,
    tenantId: string,
    organizationIds: readonly string[],
    forumId: string,
  ): Promise<LmsForumRef | null> {
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        organization_id: string;
        class_id: string;
        is_locked: boolean;
      }>
    >`
      SELECT f.id, c.organization_id, c.id AS class_id, f.is_locked
      FROM discussion_forums f
      JOIN classes c ON c.id = f.class_id AND c.tenant_id = f.tenant_id
      WHERE f.id = ${forumId}::uuid AND f.tenant_id = ${tenantId}::uuid
        AND c.organization_id = ANY(${[...organizationIds]}::uuid[])
      LIMIT 1`;
    const r = rows[0];
    return r
      ? {
          id: r.id,
          organizationId: r.organization_id,
          classId: r.class_id,
          forumLocked: r.is_locked,
        }
      : null;
  }

  async findContribution(
    tx: LmsTx,
    tenantId: string,
    organizationIds: readonly string[],
    contributionId: string,
  ): Promise<LmsContributionRef | null> {
    const rows = await tx.$queryRaw<Row[]>`
      WITH RECURSIVE chain AS (
        SELECT p.id, p.parent_post_id, 0 AS depth
        FROM forum_posts p
        WHERE p.id = ${contributionId}::uuid AND p.tenant_id = ${tenantId}::uuid
        UNION ALL
        SELECT q.id, q.parent_post_id, chain.depth + 1
        FROM forum_posts q JOIN chain ON q.id = chain.parent_post_id
        WHERE q.tenant_id = ${tenantId}::uuid AND chain.depth < ${MAX_THREAD_DEPTH}
      )
      SELECT p.id, p.forum_id, p.parent_post_id, p.author_id, p.created_at,
             c.organization_id, c.id AS class_id, f.is_locked,
             (SELECT id FROM chain WHERE parent_post_id IS NULL LIMIT 1) AS topic_id
      FROM forum_posts p
      JOIN discussion_forums f ON f.id = p.forum_id AND f.tenant_id = p.tenant_id
      JOIN classes c ON c.id = f.class_id AND c.tenant_id = f.tenant_id
      WHERE p.id = ${contributionId}::uuid AND p.tenant_id = ${tenantId}::uuid
        AND c.organization_id = ANY(${[...organizationIds]}::uuid[])
      LIMIT 1`;
    const r = rows[0];
    return r && r.topic_id ? toRef(r) : null;
  }

  async lockThread(
    tx: LmsTx,
    tenantId: string,
    topicId: string,
  ): Promise<void> {
    await tx.$queryRaw`
      SELECT id FROM forum_posts
      WHERE id = ${topicId}::uuid AND tenant_id = ${tenantId}::uuid
      FOR UPDATE`;
  }

  async isCurrentAudience(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    classId: string,
    actorId: string,
  ): Promise<boolean> {
    const rows = await tx.$queryRaw<Array<{ ok: number }>>`
      SELECT 1 AS ok FROM (${this.audienceSql(tenantId, organizationId, classId)}) a
      WHERE a.profile_id = ${actorId}::uuid
      LIMIT 1`;
    return rows.length > 0;
  }

  async currentAudience(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    classId: string,
  ): Promise<string[]> {
    const rows = await tx.$queryRaw<Array<{ profile_id: string }>>`
      SELECT DISTINCT a.profile_id
      FROM (${this.audienceSql(tenantId, organizationId, classId)}) a
      ORDER BY a.profile_id
      LIMIT ${MAX_AUDIENCE}`;
    return rows.map((r) => r.profile_id);
  }

  /**
   * Current class audience: actively enrolled learners of the class and the
   * class teacher, all in the same tenant and leaf school. A withdrawn,
   * deleted or re-sectioned learner leaves the audience immediately.
   */
  private audienceSql(
    tenantId: string,
    organizationId: string,
    classId: string,
  ) {
    return Prisma.sql`
      SELECT s.profile_id
      FROM students s
      JOIN student_enrollments e
        ON e.student_id = s.id AND e.tenant_id = s.tenant_id
       AND e.status = 'enrolled' AND e.deleted_at IS NULL
      JOIN class_sections cs
        ON cs.id = e.class_section_id AND cs.tenant_id = e.tenant_id
       AND cs.class_id = ${classId}::uuid
      WHERE s.tenant_id = ${tenantId}::uuid
        AND s.organization_id = ${organizationId}::uuid
        AND s.deleted_at IS NULL AND s.current_status = 'active'
        AND s.profile_id IS NOT NULL
      UNION
      SELECT st.profile_id
      FROM classes c
      JOIN staff st
        ON st.id = c.class_teacher_id AND st.tenant_id = c.tenant_id
       AND st.organization_id = c.organization_id AND st.deleted_at IS NULL
      WHERE c.id = ${classId}::uuid AND c.tenant_id = ${tenantId}::uuid
        AND c.organization_id = ${organizationId}::uuid
        AND st.profile_id IS NOT NULL`;
  }

  async insertContribution(
    tx: LmsTx,
    row: LmsNewContribution,
  ): Promise<string> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      INSERT INTO forum_posts
        (tenant_id, forum_id, parent_post_id, author_id, content, attachments,
         is_pinned, created_at, updated_at)
      VALUES
        (${row.tenantId}::uuid, ${row.forumId}::uuid, ${row.parentId}::uuid,
         ${row.authorId}::uuid, ${row.body}, NULL, false, NOW(), NOW())
      RETURNING id`;
    return rows[0].id;
  }

  async listThread(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    topicId: string,
    after: { createdAt: Date; id: string } | null,
    limit: number,
  ): Promise<Array<LmsContributionRef & { body: string }>> {
    const afterAt = after?.createdAt ?? new Date(0);
    const afterId = after?.id ?? '00000000-0000-0000-0000-000000000000';
    const rows = await tx.$queryRaw<Row[]>`
      WITH RECURSIVE thread AS (
        SELECT p.id, 0 AS depth FROM forum_posts p
        WHERE p.id = ${topicId}::uuid AND p.tenant_id = ${tenantId}::uuid
        UNION ALL
        SELECT q.id, thread.depth + 1 FROM forum_posts q
        JOIN thread ON q.parent_post_id = thread.id
        WHERE q.tenant_id = ${tenantId}::uuid AND thread.depth < ${MAX_THREAD_DEPTH}
      )
      SELECT p.id, p.forum_id, p.parent_post_id, p.author_id, p.created_at,
             p.content, c.organization_id, c.id AS class_id, f.is_locked,
             ${topicId}::uuid AS topic_id
      FROM thread t
      JOIN forum_posts p ON p.id = t.id AND p.tenant_id = ${tenantId}::uuid
      JOIN discussion_forums f ON f.id = p.forum_id AND f.tenant_id = p.tenant_id
      JOIN classes c ON c.id = f.class_id AND c.tenant_id = f.tenant_id
      WHERE c.organization_id = ${organizationId}::uuid
        AND (p.created_at, p.id) > (${afterAt}, ${afterId}::uuid)
      ORDER BY p.created_at, p.id
      LIMIT ${limit}`;
    return rows.map((r) => ({ ...toRef(r), body: r.content ?? '' }));
  }

  async descendantsOf(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    ids: readonly string[],
  ): Promise<string[]> {
    if (ids.length === 0) return [];
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      WITH RECURSIVE d AS (
        SELECT q.id, 1 AS depth FROM forum_posts q
        WHERE q.parent_post_id = ANY(${[...ids]}::uuid[]) AND q.tenant_id = ${tenantId}::uuid
        UNION ALL
        SELECT q.id, d.depth + 1 FROM forum_posts q JOIN d ON q.parent_post_id = d.id
        WHERE q.tenant_id = ${tenantId}::uuid AND d.depth < ${MAX_THREAD_DEPTH}
      )
      SELECT DISTINCT d.id FROM d
      JOIN forum_posts p ON p.id = d.id AND p.tenant_id = ${tenantId}::uuid
      JOIN discussion_forums f ON f.id = p.forum_id AND f.tenant_id = p.tenant_id
      JOIN classes c ON c.id = f.class_id AND c.tenant_id = f.tenant_id
      WHERE c.organization_id = ${organizationId}::uuid
      LIMIT ${MAX_AUDIENCE}`;
    return rows.map((r) => r.id);
  }

  async redactContribution(
    tx: LmsTx,
    tenantId: string,
    organizationId: string,
    contributionId: string,
  ): Promise<boolean> {
    const n = await tx.$executeRaw`
      UPDATE forum_posts p SET content = ${REDACTED}, attachments = NULL,
             updated_at = NOW()
      FROM discussion_forums f, classes c
      WHERE p.id = ${contributionId}::uuid AND p.tenant_id = ${tenantId}::uuid
        AND f.id = p.forum_id AND f.tenant_id = p.tenant_id
        AND c.id = f.class_id AND c.tenant_id = f.tenant_id
        AND c.organization_id = ${organizationId}::uuid`;
    return n > 0;
  }
}
