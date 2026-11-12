import { ForbiddenException, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  TimetableVersionCurrentQueryDto,
  TimetableVersionCurrentViewDto,
} from './dto/timetable-version.dto';
import {
  TIMETABLE_VERSIONS_FEATURE,
  TIMETABLE_VERSIONS_MIGRATION,
} from './timetable-version-policy.helper';
import { timetableVersionSchool } from './timetable-version-scope.helper';
import { recordTimetableSignal } from './timetable-version-signals.helper';
import {
  resolveTimetableSlotNames,
  withTimetableSlotNames,
} from './timetable-version-slot-names.helper';
import {
  currentTimetablePeriod,
  custodyMinutesOf,
  periodDstDates,
  SLOT_VIEW_SELECT,
  timetableFreshness,
  timetableResync,
  toSlotView,
} from './timetable-version-view.helper';

/**
 * View (FR-013, FR-015): the projection of the ONE currently published version of the
 * caller's own school, read through the publication pointer and only ever with
 * state = 'published'. A draft, a withdrawn or a superseded version is never returned.
 * An unauthorized, foreign or revoked request gets the same generic answer as an empty
 * one, so nothing about another school's schedule is revealed. Each slot carries
 * nullable subject and room names resolved inside the caller's tenant and school only.
 */
@Injectable()
export class TimetableVersionViewService {
  constructor(private readonly prisma: PrismaService) {}

  current(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    query: TimetableVersionCurrentQueryDto,
  ): Promise<TimetableVersionCurrentViewDto> {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      async () => {
        const org = await this.school(actorId, tenantId, scope);
        const staffId = await this.relationship(actorId, tenantId, org, query);
        const periodId =
          query.period_id ??
          (await currentTimetablePeriod(this.prisma, tenantId));
        const pointer = periodId
          ? await this.prisma.timetable_publication_pointer.findFirst({
              where: {
                tenant_id: tenantId,
                organization_id: org,
                period_id: periodId,
              },
              select: { version_id: true, pointer_version: true },
            })
          : null;
        if (!pointer?.version_id) throw this.denied('empty');
        const version = await this.prisma.timetable_versions.findFirst({
          where: {
            id: pointer.version_id,
            tenant_id: tenantId,
            organization_id: org,
            state: 'published',
          },
          select: {
            id: true,
            version_no: true,
            period_id: true,
            school_timezone: true,
            published_at: true,
            policy_versions: true,
          },
        });
        if (!version) throw this.denied('empty');
        const now = new Date();
        const withdrawal = await this.prisma.timetable_withdrawals.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: org,
            version_id: version.id,
            kind: 'withdraw',
          },
          select: { effective_at: true, notice_message: true },
        });
        if (withdrawal && withdrawal.effective_at.getTime() <= now.getTime()) {
          throw this.denied('withdrawn');
        }
        const limit = Math.min(query.limit ?? 25, 100);
        const rows = await this.prisma.timetable_version_slots.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: org,
            version_id: version.id,
            ...(query.cursor ? { slot_no: { gt: query.cursor } } : {}),
            ...(staffId ? { staff_ids: { has: staffId } } : {}),
          },
          orderBy: { slot_no: 'asc' },
          take: limit + 1,
          select: SLOT_VIEW_SELECT,
        });
        const more = rows.length > limit;
        const page = more ? rows.slice(0, limit) : rows;
        const dst = await periodDstDates(
          this.prisma,
          tenantId,
          version.period_id,
          version.school_timezone,
        );
        const names = await resolveTimetableSlotNames(
          this.prisma,
          tenantId,
          org,
          page,
        );
        return {
          version: {
            id: version.id,
            version_no: version.version_no,
            state: 'published' as const,
            period_id: version.period_id,
            school_timezone: version.school_timezone,
          },
          freshness: timetableFreshness({
            now,
            publishedAt: version.published_at,
            custodyMinutes: custodyMinutesOf(version.policy_versions),
            cacheObservedAt: query.cache_observed_at,
            withdrawal,
          }),
          resync: timetableResync(
            query.since_pointer_version,
            pointer.pointer_version,
          ),
          labels: { dst_transition_dates: dst },
          slots: page.map((row) =>
            withTimetableSlotNames(toSlotView(row, dst, staffId), names),
          ),
          meta: {
            limit,
            hasMore: more,
            nextCursor: more ? page[page.length - 1].slot_no : null,
          },
        };
      },
    );
  }

  private async school(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    try {
      return await timetableVersionSchool(
        this.prisma,
        actorId,
        tenantId,
        scope,
      );
    } catch (error) {
      if (error instanceof ForbiddenException) throw this.denied('school');
      throw error;
    }
  }

  /** A teacher sees their own assigned slots; school scope is for capability holders. */
  private async relationship(
    actorId: string,
    tenantId: string,
    org: string,
    query: TimetableVersionCurrentQueryDto,
  ) {
    if (query.scope === 'school') return undefined;
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: actorId, tenant_id: tenantId, organization_id: org },
      select: { id: true },
    });
    if (!staff) throw this.denied('relationship');
    return staff.id;
  }

  private denied(reason: string) {
    recordTimetableSignal('timetable_view_denied_total', { reason });
    return new DomainException(
      ErrorCode.TIMETABLE_NO_PUBLISHED_VERSION,
      'No timetable is published',
    );
  }
}
