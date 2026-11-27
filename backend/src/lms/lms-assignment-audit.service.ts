import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { LmsAssignmentModelPageQueryDto } from './dto/lms-assignment-model.dto';
import {
  loadAssignmentForStaff,
  requireTenantId,
} from './lms-assignment-model-access.helper';
import {
  decodeLmsCursor,
  encodeLmsCursor,
  lmsPageLimit,
} from './lms-page-cursor.helper';
import {
  mapAttemptVersion,
  mapLateness,
  type LmsAttemptVersionView,
  type LmsLatenessView,
} from './lms-attempt-view.helper';

export interface LmsPage<T> {
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

/**
 * FR-007 / FR-005: audit reads. Prior attempt versions (the retained bytes and provenance)
 * and lateness facts, each keyset-paginated and scoped by tenant, assignment and the
 * caller's school. The routes that call these demand their own capability; content is
 * never returned by any learner-facing route.
 */
@Injectable()
export class LmsAssignmentAuditService {
  constructor(private readonly prisma: PrismaService) {}

  async versions(
    userId: string,
    assignmentId: string,
    attemptId: string,
    query: LmsAssignmentModelPageQueryDto,
    roleRows: readonly ActorRoleRow[],
  ): Promise<LmsPage<LmsAttemptVersionView>> {
    const tenantId = await requireTenantId(this.prisma, userId);
    await loadAssignmentForStaff(this.prisma, tenantId, assignmentId, roleRows);
    const attempt = await this.prisma.lms_assignment_attempts.findFirst({
      where: {
        id: attemptId,
        tenant_id: tenantId,
        assignment_id: assignmentId,
      },
      select: { id: true },
    });
    if (!attempt) throw new NotFoundException('Attempt not found');
    const limit = lmsPageLimit(query.limit);
    const after = decodeLmsCursor(tenantId, query.cursor);
    const rows = await this.prisma.lms_attempt_versions.findMany({
      where: {
        tenant_id: tenantId,
        assignment_id: assignmentId,
        attempt_id: attemptId,
        ...(typeof after === 'number' ? { version_no: { gt: after } } : {}),
      },
      orderBy: { version_no: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map(mapAttemptVersion),
      meta: {
        limit,
        hasMore: rows.length > limit,
        nextCursor:
          rows.length > limit
            ? encodeLmsCursor(tenantId, page[page.length - 1].version_no)
            : null,
      },
    };
  }

  async lateness(
    userId: string,
    assignmentId: string,
    query: LmsAssignmentModelPageQueryDto,
    roleRows: readonly ActorRoleRow[],
  ): Promise<LmsPage<LmsLatenessView>> {
    const tenantId = await requireTenantId(this.prisma, userId);
    await loadAssignmentForStaff(this.prisma, tenantId, assignmentId, roleRows);
    const limit = lmsPageLimit(query.limit);
    const after = decodeLmsCursor(tenantId, query.cursor);
    const rows = await this.prisma.lms_lateness_facts.findMany({
      where: {
        tenant_id: tenantId,
        assignment_id: assignmentId,
        ...(typeof after === 'string' ? { id: { gt: after } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map(mapLateness),
      meta: {
        limit,
        hasMore: rows.length > limit,
        nextCursor:
          rows.length > limit
            ? encodeLmsCursor(tenantId, page[page.length - 1].id)
            : null,
      },
    };
  }
}
