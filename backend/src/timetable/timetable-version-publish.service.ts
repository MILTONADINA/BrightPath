import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  TimetableVersionPageQueryDto,
  TimetableVersionPublishDto,
  TimetableVersionPublishedViewDto,
} from './dto/timetable-version.dto';
import { runTimetableValidation } from './timetable-version-draft.helper';
import {
  mapTimetableDbError,
  publishedCollisionOnly,
  timetableDbToken,
} from './timetable-version-errors.helper';
import {
  TIMETABLE_VERSIONS_FEATURE,
  TIMETABLE_VERSIONS_MIGRATION,
} from './timetable-version-policy.helper';
import {
  PUBLISHED_SELECT,
  toPublishedView,
} from './timetable-version-published.helper';
import { timetableVersionSchool } from './timetable-version-scope.helper';
import { recordTimetableSignal } from './timetable-version-signals.helper';

/**
 * Publication (FR-011, FR-012, FR-005, FR-006, FR-017). The database function
 * re-validates at commit, reserves rooms, staff and cohorts behind the exclusion
 * constraint, supersedes the previous version and moves the pointer in one
 * transaction. A refusal leaves the published version and every reservation untouched.
 * Supersession happens only here: no other operation can replace a published version.
 */
@Injectable()
export class TimetableVersionPublishService {
  constructor(private readonly prisma: PrismaService) {}

  publish(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    draftId: string,
    dto: TimetableVersionPublishDto,
  ): Promise<TimetableVersionPublishedViewDto> {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      async () => {
        const org = await timetableVersionSchool(
          this.prisma,
          actorId,
          tenantId,
          scope,
        );
        const tz = await resolveTenantTimezone(this.prisma, tenantId);
        let versionId: string;
        try {
          const rows = await this.prisma.$queryRaw<
            { id: string }[]
          >`SELECT public.timetable_version_publish(${tenantId}::uuid, ${org}::uuid, ${draftId}::uuid, ${actorId}::uuid, ${dto.intent_id}::uuid, ${dto.base_version}::int, ${tz}) AS id`;
          versionId = rows[0].id;
        } catch (error) {
          throw await this.refusal(error, tenantId, org, draftId, tz);
        }
        recordTimetableSignal('timetable_publish_total', { outcome: 'ok' });
        const row = await this.prisma.timetable_versions.findFirstOrThrow({
          where: { id: versionId, tenant_id: tenantId, organization_id: org },
          select: PUBLISHED_SELECT,
        });
        return toPublishedView(row);
      },
    );
  }

  deliveries(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    versionId: string,
    query: TimetableVersionPageQueryDto,
  ) {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      async () => {
        const org = await timetableVersionSchool(
          this.prisma,
          actorId,
          tenantId,
          scope,
        );
        const version = await this.prisma.timetable_versions.findFirst({
          where: {
            id: versionId,
            tenant_id: tenantId,
            organization_id: org,
            state: { in: ['published', 'superseded', 'withdrawn'] },
          },
          select: { id: true },
        });
        if (!version) {
          throw new DomainException(
            ErrorCode.TIMETABLE_VERSION_NOT_FOUND,
            'Timetable version not found',
          );
        }
        const limit = Math.min(query.limit ?? 25, 100);
        const rows = await this.prisma.timetable_deliveries.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: org,
            version_id: versionId,
            ...(query.cursor ? { id: { gt: query.cursor } } : {}),
          },
          orderBy: { id: 'asc' },
          take: limit + 1,
          select: {
            id: true,
            recipient_id: true,
            state: true,
            attempt_count: true,
            last_failure_code: true,
            updated_at: true,
          },
        });
        const more = rows.length > limit;
        const data = more ? rows.slice(0, limit) : rows;
        return {
          data,
          pagination: 'LIVE_KEYSET' as const,
          meta: {
            limit,
            hasMore: more,
            nextCursor: more ? data[data.length - 1].id : null,
          },
        };
      },
    );
  }

  private async refusal(
    error: unknown,
    tenantId: string,
    org: string,
    draftId: string,
    tz: string,
  ): Promise<unknown> {
    const token = timetableDbToken(error);
    let report: Record<string, unknown>[] | undefined;
    if (token === 'timetable.validation_failed') {
      report = await runTimetableValidation(
        this.prisma,
        tenantId,
        org,
        draftId,
        tz,
      );
      recordTimetableSignal('timetable_validation_failure_total', {
        type: 'publish',
      });
    }
    if (
      token === 'timetable.resource_conflict' ||
      publishedCollisionOnly(report)
    ) {
      recordTimetableSignal('timetable_resource_conflict_total', {
        kind: 'publish',
      });
    }
    recordTimetableSignal('timetable_publish_total', {
      outcome: token ? 'refused' : 'error',
    });
    try {
      return mapTimetableDbError(error, report);
    } catch (mapped) {
      return mapped;
    }
  }
}
