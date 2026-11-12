import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { TimetableVersionUtilizationQueryDto } from './dto/timetable-version.dto';
import {
  latestTimetablePolicy,
  TIMETABLE_VERSIONS_FEATURE,
  TIMETABLE_VERSIONS_MIGRATION,
} from './timetable-version-policy.helper';
import { timetableVersionSchool } from './timetable-version-scope.helper';

export interface UtilizationRow {
  resource_kind: string;
  resources: number;
  reserved_minutes: number;
}

/**
 * Utilization report (FR-007). It states its scope, interval and source versions, and
 * is labelled complete only when nothing is omitted or stale: no published version, a
 * policy that changed since publication, an interval outside the period, or a pending
 * withdrawal each make it incomplete, with the reason named.
 */
@Injectable()
export class TimetableVersionUtilizationService {
  constructor(private readonly prisma: PrismaService) {}

  report(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    query: TimetableVersionUtilizationQueryDto,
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
        const term = await this.prisma.terms.findFirst({
          where: { id: query.period_id, tenant_id: tenantId },
          select: { start_date: true, end_date: true },
        });
        if (!term) {
          throw new DomainException(
            ErrorCode.TIMETABLE_VERSION_NOT_FOUND,
            'Academic period not found',
          );
        }
        const pointer =
          await this.prisma.timetable_publication_pointer.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: org,
              period_id: query.period_id,
            },
            select: { version_id: true, pointer_version: true },
          });
        const version = pointer?.version_id
          ? await this.prisma.timetable_versions.findFirst({
              where: {
                id: pointer.version_id,
                tenant_id: tenantId,
                organization_id: org,
                state: 'published',
              },
              select: {
                id: true,
                version_no: true,
                school_timezone: true,
                policy_versions: true,
              },
            })
          : null;
        const policy = await latestTimetablePolicy(this.prisma, tenantId, org);
        const snapshotPolicyId =
          (version?.policy_versions as { policy_version_id?: string } | null)
            ?.policy_version_id ?? null;
        const timezone =
          version?.school_timezone ??
          (await resolveTenantTimezone(this.prisma, tenantId));
        const reasons: string[] = [];
        if (!version) reasons.push('no_published_version');
        if (!policy) reasons.push('policy_missing');
        if (version && policy && snapshotPolicyId !== policy.id)
          reasons.push('stale_policy_source');
        const day = (d: Date) => d.toISOString().slice(0, 10);
        if (
          query.from > query.to ||
          query.from < day(term.start_date) ||
          query.to > day(term.end_date)
        ) {
          reasons.push('interval_outside_period');
        }
        const pending = version
          ? await this.prisma.timetable_withdrawals.findFirst({
              where: {
                tenant_id: tenantId,
                organization_id: org,
                version_id: version.id,
                kind: 'withdraw',
              },
              select: { id: true },
            })
          : null;
        if (pending) reasons.push('withdrawal_scheduled');
        const totals =
          version && !reasons.includes('interval_outside_period')
            ? await this.totals(tenantId, org, version.id, query, timezone)
            : [];
        return {
          scope: { organization_id: org, period_id: query.period_id },
          interval: { from: query.from, to: query.to, timezone },
          source_versions: {
            published_version_id: version?.id ?? null,
            published_version_no: version?.version_no ?? null,
            published_policy_version_id: snapshotPolicyId,
            current_policy_version_id: policy?.id ?? null,
            pointer_version: pointer?.pointer_version ?? null,
          },
          completeness: { complete: reasons.length === 0, reasons },
          totals,
        };
      },
    );
  }

  private totals(
    tenantId: string,
    org: string,
    versionId: string,
    query: TimetableVersionUtilizationQueryDto,
    tz: string,
  ) {
    return this.prisma.$queryRaw<UtilizationRow[]>`
      WITH win AS (
        SELECT tstzrange((${query.from}::date)::timestamp AT TIME ZONE ${tz},
                         ((${query.to}::date + 1))::timestamp AT TIME ZONE ${tz}, '[)') AS r)
      SELECT r.resource_kind,
             count(DISTINCT r.resource_id)::int AS resources,
             COALESCE(sum(extract(epoch FROM upper(r.during * win.r) - lower(r.during * win.r)) / 60), 0)::int AS reserved_minutes
        FROM public.timetable_reservations r, win
       WHERE r.tenant_id = ${tenantId}::uuid
         AND r.organization_id = ${org}::uuid
         AND r.version_id = ${versionId}::uuid
         AND r.released_at IS NULL
         AND r.during && win.r
       GROUP BY r.resource_kind
       ORDER BY r.resource_kind`;
  }
}
