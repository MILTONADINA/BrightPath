import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  TimetableVersionExceptionListPageDto,
  TimetableVersionListPageDto,
  TimetableVersionListPageQueryDto,
  TimetableVersionListQueryDto,
} from './dto/timetable-version-list.dto';
import {
  TIMETABLE_EXCEPTION_LIST_SELECT,
  TIMETABLE_VERSION_LIST_SELECT,
  timetableListLimit,
  timetableListNotFound,
  timetableListPage,
  timetableListSchool,
  toTimetableExceptionListItem,
  toTimetableVersionListItem,
  versionsAfterCursor,
} from './timetable-version-list.helper';
import {
  latestTimetablePolicy,
  TIMETABLE_VERSIONS_FEATURE,
  TIMETABLE_VERSIONS_MIGRATION,
} from './timetable-version-policy.helper';

/**
 * Authoring reads for the portal Versions list and Exceptions drawer (FR-018 support
 * reads). Both are keyset-paged (default 25, max 100), predicate tenant_id AND the one
 * leaf school (organization_id) on every query, return version headers or exception
 * facts only (never slot contents) and answer a missing, foreign or other-school id with
 * one generic not-found. Read-only: no effect, no audit row.
 */
@Injectable()
export class TimetableVersionListService {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest-first version headers of the school, optionally one period or state. */
  list(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    query: TimetableVersionListQueryDto,
  ): Promise<TimetableVersionListPageDto> {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      async () => {
        const org = await timetableListSchool(
          this.prisma,
          actorId,
          tenantId,
          scope,
          'versions',
        );
        const limit = timetableListLimit(query.limit);
        const base = {
          tenant_id: tenantId,
          organization_id: org,
          ...(query.period_id ? { period_id: query.period_id } : {}),
          ...(query.state ? { state: query.state } : {}),
        };
        let after: Prisma.timetable_versionsWhereInput = {};
        if (query.cursor) {
          const cursor = await this.prisma.timetable_versions.findFirst({
            where: { ...base, id: query.cursor },
            select: { id: true, created_at: true },
          });
          if (!cursor) throw timetableListNotFound('versions');
          after = versionsAfterCursor(cursor);
        }
        const rows = await this.prisma.timetable_versions.findMany({
          where: { AND: [base, after] },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: limit + 1,
          select: TIMETABLE_VERSION_LIST_SELECT,
        });
        const page = timetableListPage(rows, limit);
        return {
          data: page.data.map(toTimetableVersionListItem),
          pagination: 'LIVE_KEYSET' as const,
          meta: page.meta,
        };
      },
    );
  }

  /**
   * Clash exceptions of one version with read-time status (active, expired, stale).
   * Exceptions are recorded on the draft; a published, superseded or withdrawn
   * version shows the exceptions of the draft it was published from.
   */
  exceptions(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    versionId: string,
    query: TimetableVersionListPageQueryDto,
  ): Promise<TimetableVersionExceptionListPageDto> {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      async () => {
        const org = await timetableListSchool(
          this.prisma,
          actorId,
          tenantId,
          scope,
          'exceptions',
        );
        const version = await this.prisma.timetable_versions.findFirst({
          where: { id: versionId, tenant_id: tenantId, organization_id: org },
          select: { id: true, source_draft_id: true },
        });
        if (!version) throw timetableListNotFound('exceptions');
        const owner = version.source_draft_id ?? version.id;
        const limit = timetableListLimit(query.limit);
        const rows = await this.prisma.timetable_clash_exceptions.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: org,
            version_id: owner,
            ...(query.cursor ? { id: { gt: query.cursor } } : {}),
          },
          orderBy: { id: 'asc' },
          take: limit + 1,
          select: TIMETABLE_EXCEPTION_LIST_SELECT,
        });
        const policy = await latestTimetablePolicy(this.prisma, tenantId, org);
        const now = new Date();
        const page = timetableListPage(rows, limit);
        return {
          data: page.data.map((row) =>
            toTimetableExceptionListItem(row, policy, now),
          ),
          pagination: 'LIVE_KEYSET' as const,
          meta: page.meta,
        };
      },
    );
  }
}
