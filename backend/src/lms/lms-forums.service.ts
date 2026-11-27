import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsDiscussionForumCreateDto } from './dto/create-forum.dto';
import { authorizeLmsRefs } from './lms-refs-guard';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { LMS_FORUM_AUTHOR_ROLES } from './lms-access-roles';
import { lmsNotFound } from './lms-discussion-unlocking.helper';
import {
  type LmsLegacyForumRow,
  insertLmsLegacyForum,
  lmsFeature67OperationDisabled,
} from './lms-forums-legacy-bridge.helper';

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

/**
 * LmsForumsService — the legacy forum create (feature 67 migration).
 *
 * `discussion_forums` exists in the database (baseline migration) but is not
 * modelled in schema.prisma, so the write is a parameterized raw statement.
 * Prisma runs as service_role and bypasses RLS, so the write is predicated on
 * the caller's tenant AND the leaf school of the referenced class. The client
 * never supplies tenant_id, created_by or is_locked: a lock is only the
 * versioned lock transition. Posts no longer write here; the legacy post
 * route is bridged onto the reply transition (lms-forums-legacy-bridge).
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

  private static forumView(r: LmsLegacyForumRow): DiscussionForumView {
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

  /**
   * POST /lms/forums — every client reference is first proved to be in the
   * caller's tenant and the route-authorizing role rows are bound to the
   * class's school (authorizeLmsRefs, 403 otherwise). A forum with no class
   * school is refused: it could never be resolved by the discussion path.
   */
  async createForum(
    userId: string,
    dto: LmsDiscussionForumCreateDto,
    authorizedRoleRows: readonly ActorRoleRow[] = [],
  ): Promise<DiscussionForumView | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const refs = await authorizeLmsRefs(
      this.prisma,
      tenantId,
      dto,
      authorizedRoleRows,
      LMS_FORUM_AUTHOR_ROLES,
    );
    if (!dto.class_id || !refs.organizationId) lmsFeature67OperationDisabled();
    const row = await insertLmsLegacyForum(
      this.prisma,
      { tenantId, organizationId: refs.organizationId, actorId: userId },
      dto,
    );
    if (!row) lmsNotFound();
    return LmsForumsService.forumView(row);
  }
}
