import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDiscussionForumDto } from './dto/create-discussion-forum.dto';
import { CreateForumPostDto } from './dto/create-forum-post.dto';
import { authorizeLmsRefs } from './lms-refs-guard';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';

/** Portal-facing discussion-forum shape (dates as ISO strings). */
export interface DiscussionForumView {
  id: string;
  tenant_id: string;
  course_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  title: string;
  description: string | null;
  created_by: string;
  is_locked: boolean;
  created_at: string;
  updated_at: string;
}

/** Portal-facing forum-post shape (dates as ISO strings). */
export interface ForumPostView {
  id: string;
  tenant_id: string;
  forum_id: string;
  parent_post_id: string | null;
  author_id: string;
  content: string;
  attachments: Record<string, unknown> | null;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

type ForumRow = Omit<DiscussionForumView, 'created_at' | 'updated_at'> & {
  created_at: Date;
  updated_at: Date;
};
type PostRow = Omit<ForumPostView, 'created_at' | 'updated_at'> & {
  created_at: Date;
  updated_at: Date;
};

/**
 * LmsForumsService — create discussion forums and forum posts.
 *
 * The `discussion_forums` and `forum_posts` tables exist in the database
 * (baseline migration) but are NOT modeled in schema.prisma, so access goes
 * through parameterized `$queryRaw` (the same honest-raw-SQL pattern used for
 * `data_processing_consents`). Every query is tenant-scoped from the JWT
 * subject; the client never supplies tenant_id, created_by, or author_id.
 */
@Injectable()
export class LmsForumsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private static forumView(r: ForumRow): DiscussionForumView {
    return {
      id: r.id,
      tenant_id: r.tenant_id,
      course_id: r.course_id,
      subject_id: r.subject_id,
      class_id: r.class_id,
      title: r.title,
      description: r.description,
      created_by: r.created_by,
      is_locked: r.is_locked,
      created_at: r.created_at.toISOString(),
      updated_at: r.updated_at.toISOString(),
    };
  }

  private static postView(r: PostRow): ForumPostView {
    return {
      id: r.id,
      tenant_id: r.tenant_id,
      forum_id: r.forum_id,
      parent_post_id: r.parent_post_id,
      author_id: r.author_id,
      content: r.content,
      attachments: r.attachments ?? null,
      is_pinned: r.is_pinned,
      created_at: r.created_at.toISOString(),
      updated_at: r.updated_at.toISOString(),
    };
  }

  /** POST /lms/forums — persist a discussion-forum row (tenant from JWT). */
  async createForum(
    userId: string,
    dto: CreateDiscussionForumDto,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ): Promise<DiscussionForumView | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    await authorizeLmsRefs(
      this.prisma,
      tenantId,
      dto,
      authorizedRoleRows,
      LMS_FORUM_AUTHOR_ROLES,
    );
    const rows = await this.prisma.$queryRaw<ForumRow[]>`
      INSERT INTO discussion_forums
        (tenant_id, course_id, subject_id, class_id, title, description,
         created_by, is_locked, created_at, updated_at)
      VALUES
        (${tenantId}::uuid, ${dto.course_id ?? null}::uuid,
         ${dto.subject_id ?? null}::uuid, ${dto.class_id ?? null}::uuid,
         ${dto.title}, ${dto.description ?? null}, ${userId}::uuid,
         ${dto.is_locked ?? false}, NOW(), NOW())
      RETURNING id, tenant_id, course_id, subject_id, class_id, title,
                description, created_by, is_locked, created_at, updated_at
    `;
    return LmsForumsService.forumView(rows[0]);
  }

  /** POST /lms/forums/:forumId/posts — persist a post after re-asserting the
   * parent forum belongs to the caller's tenant and is not locked. */
  async createPost(
    userId: string,
    forumId: string,
    dto: CreateForumPostDto,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ): Promise<ForumPostView | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const forum = await this.prisma.$queryRaw<
      Array<{
        id: string;
        is_locked: boolean;
        course_id: string | null;
        subject_id: string | null;
        class_id: string | null;
      }>
    >`
      SELECT id, is_locked, course_id, subject_id, class_id
      FROM discussion_forums
      WHERE id = ${forumId}::uuid AND tenant_id = ${tenantId}::uuid
      LIMIT 1
    `;
    if (!forum.length) throw new NotFoundException('Forum not found');
    await authorizeLmsRefs(
      this.prisma,
      tenantId,
      forum[0],
      authorizedRoleRows,
      [...LMS_FORUM_AUTHOR_ROLES, 'student'],
    );
    if (forum[0].is_locked) throw new ForbiddenException('Forum is locked');
    if (dto.parent_post_id) {
      const parent = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM forum_posts
        WHERE id = ${dto.parent_post_id}::uuid
          AND forum_id = ${forumId}::uuid
          AND tenant_id = ${tenantId}::uuid
        LIMIT 1
      `;
      if (!parent.length) {
        throw new BadRequestException('Parent post not found in this forum');
      }
    }
    const attachments =
      dto.attachments == null ? null : JSON.stringify(dto.attachments);
    const rows = await this.prisma.$queryRaw<PostRow[]>`
      INSERT INTO forum_posts
        (tenant_id, forum_id, parent_post_id, author_id, content, attachments,
         is_pinned, created_at, updated_at)
      VALUES
        (${tenantId}::uuid, ${forumId}::uuid,
         ${dto.parent_post_id ?? null}::uuid, ${userId}::uuid, ${dto.content},
         ${attachments}::jsonb, false, NOW(), NOW())
      RETURNING id, tenant_id, forum_id, parent_post_id, author_id, content,
                attachments, is_pinned, created_at, updated_at
    `;
    return LmsForumsService.postView(rows[0]);
  }
}
