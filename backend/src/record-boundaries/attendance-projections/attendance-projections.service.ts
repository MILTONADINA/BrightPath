import { Injectable } from '@nestjs/common';
import { withPolicyBoundRead } from '../../attendance/attendance-projection-policy.helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { resolveTenantTimezone } from '../../common/tenant-timezone.util';
import { PrismaService } from '../../prisma/prisma.service';
import { RECORD_BOUNDARY_PAGE_MAX } from '../record-boundary-common.helper';
import {
  RecordBoundariesAttendanceCourseProjectionDto,
  RecordBoundariesAttendanceCourseProjectionPageDto,
  RecordBoundariesAttendanceProjectionQueryDto,
} from './dto/attendance-projection.dto';
import {
  cohortLearnerPage,
  learnerCohortPage,
  resolveAssignedCohort,
  resolveOwnLearner,
} from './attendance-projection-access.helper';
import {
  loadProjectionMarks,
  parseProjectionPeriod,
  type ProjectionScope,
} from './attendance-projection-source.helper';
import { toCourseProjection } from './attendance-projection-view.helper';

/**
 * Course attendance percentages (FR-015, US-31.3). Each page is read in one
 * RepeatableRead snapshot bound to the school's published policy; a policy
 * change during the read is a typed 409 (FR-014). No warning, risk or
 * progression output is produced (warning display is not approved).
 */
@Injectable()
export class RecordBoundariesAttendanceProjectionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The caller's own (or linked) learner's course percentages. */
  async learnerCourses(
    actorId: string,
    tenantId: string,
    studentId: string,
    query: RecordBoundariesAttendanceProjectionQueryDto,
  ): Promise<RecordBoundariesAttendanceCourseProjectionPageDto> {
    const period = parseProjectionPeriod(query.from, query.to);
    const scope = await resolveOwnLearner(
      this.prisma,
      tenantId,
      actorId,
      studentId,
    );
    const limit = Math.min(query.limit ?? 20, RECORD_BOUNDARY_PAGE_MAX);
    const { policy, result } = await withPolicyBoundRead(
      this.prisma,
      tenantId,
      scope.organizationId,
      async (tx) => {
        const cohorts = await learnerCohortPage(
          tx,
          scope,
          studentId,
          query.cursor,
          limit,
        );
        const page = cohorts.slice(0, limit);
        const rows = await loadProjectionMarks(
          tx,
          scope,
          page.map((c) => c.id),
          [studentId],
          period,
        );
        return { cohorts, page, rows };
      },
    );
    const ctx = await this.context(scope, query, policy);
    return this.page(
      result.page.map((c) =>
        toCourseProjection(c, studentId, result.rows, ctx),
      ),
      result.cohorts.length > limit
        ? (result.page[result.page.length - 1]?.id ?? null)
        : null,
      ctx,
    );
  }

  /** Per-learner percentages of one cohort the instructor is assigned to. */
  async rosterLearners(
    actorId: string,
    tenantId: string,
    roleScope: ActorOrganizationScope,
    cohortId: string,
    query: RecordBoundariesAttendanceProjectionQueryDto,
  ): Promise<RecordBoundariesAttendanceCourseProjectionPageDto> {
    const period = parseProjectionPeriod(query.from, query.to);
    const { scope, cohort } = await resolveAssignedCohort(
      this.prisma,
      tenantId,
      actorId,
      roleScope,
      cohortId,
    );
    const limit = Math.min(query.limit ?? 20, RECORD_BOUNDARY_PAGE_MAX);
    const { policy, result } = await withPolicyBoundRead(
      this.prisma,
      tenantId,
      scope.organizationId,
      async (tx) => {
        const learners = await cohortLearnerPage(
          tx,
          scope,
          cohortId,
          query.cursor,
          limit,
        );
        const page = learners.slice(0, limit);
        const rows = await loadProjectionMarks(
          tx,
          scope,
          [cohortId],
          page,
          period,
        );
        return { learners, page, rows };
      },
    );
    const ctx = await this.context(scope, query, policy);
    return this.page(
      result.page.map((learnerId) =>
        toCourseProjection(cohort, learnerId, result.rows, ctx),
      ),
      result.learners.length > limit
        ? (result.page[result.page.length - 1] ?? null)
        : null,
      ctx,
    );
  }

  private async context(
    scope: ProjectionScope,
    query: RecordBoundariesAttendanceProjectionQueryDto,
    policy: { id: string; versionNo: number } | null,
  ) {
    return {
      period: { from: query.from, to: query.to },
      timezone: await resolveTenantTimezone(this.prisma, scope.tenantId),
      policy,
    };
  }

  /** No `warnings` key: warning display is not approved (FR-015). */
  private page(
    items: RecordBoundariesAttendanceCourseProjectionDto[],
    nextCursor: string | null,
    ctx: Awaited<
      ReturnType<RecordBoundariesAttendanceProjectionsService['context']>
    >,
  ): RecordBoundariesAttendanceCourseProjectionPageDto {
    return {
      items,
      next_cursor: nextCursor,
      period: ctx.period,
      timezone: ctx.timezone,
      policy_version: ctx.policy,
      decision_use: 'NONE',
    };
  }
}
