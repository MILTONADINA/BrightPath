import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LIVE_CURSOR_TTL_MS,
  canonicalDigest,
  clampPageLimit,
  decodeBoundCursor,
  toBoundPage,
  type CursorBinding,
} from '../common/page-consistency.helper';
import { findReportProjection } from './report-projection.registry';
import {
  attributePageRows,
  minimumAggregateOnly,
  type ProjectionAuthority,
  type ResourceAuthority,
} from './network-projection.helper';
import { labelReport } from './report-consistency.helper';

export interface ReportCaller {
  principalId: string;
  tenantId: string | null;
  /** Leaf organization ids from the caller's role rows (server-derived). */
  organizationIds: string[];
  /** Capabilities the caller holds (deny-by-default; none granted yet). */
  capabilities: string[];
  resourceAuthorities: ResourceAuthority[];
}

function notFound(): DomainException {
  // Unknown, unregistered, unversioned and unauthorized look the same.
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Report not found');
}

const LIVE_FACTS = {
  consistency: 'LIVE_KEYSET' as const,
  sourceChanged: false,
  scopeChanged: false,
  timedOut: false,
  estimated: false,
};

/**
 * Feature 37 FR-011 / FR-012 (BP-REPORT-VIEW-001): one bounded, authorized
 * projection per request, labelled with its consistency, cohort and as-of.
 * - Without the projection's resource authority the caller gets only the
 *   minimum aggregate, computed in the database over the full authorized
 *   cohort (never learner rows, never a page count).
 * - With it, the caller gets a LIVE_KEYSET page of rows attributed to their
 *   source school, with no page totals (O-52-3). Complete, currency-grouped
 *   totals need a SNAPSHOT, which no projection offers yet.
 */
@Injectable()
export class ReportProjectionService {
  constructor(private readonly prisma: PrismaService) {}

  async view(
    caller: ReportCaller,
    projection: string,
    query: { limit?: number; cursor?: string },
  ) {
    const definition = findReportProjection(projection);
    if (!definition || !caller.capabilities.includes(definition.capability)) {
      throw notFound();
    }
    const version = await this.prisma.report_projection_versions.findFirst({
      where: { projection, effective_from: { lte: new Date() } },
      orderBy: [{ effective_from: 'desc' }, { version: 'desc' }],
    });
    if (!version) throw notFound();
    if (!caller.tenantId || caller.organizationIds.length === 0) {
      throw new ForbiddenException('No authorized scope for this report');
    }
    const now = Date.now();
    const asOf = new Date(now);
    const organizationIds = [...new Set(caller.organizationIds)].sort();
    const authority: ProjectionAuthority = {
      tenantId: caller.tenantId,
      authorizedOrganizationIds: organizationIds,
      resourceAuthorities: caller.resourceAuthorities,
    };
    const scope = { tenantId: caller.tenantId, organizationIds, asOf };
    const header = {
      projection,
      version: version.version,
      rule_version: version.rule_version,
      cohort: `Authorized ${projection} records in ${organizationIds.length} school(s) as of ${asOf.toISOString()}`,
    };

    if (minimumAggregateOnly(authority, definition.requiredAuthority)) {
      if (!definition.aggregateSource) throw notFound();
      const allowed = new Set(organizationIds);
      const schools = (await definition.aggregateSource(this.prisma, scope))
        .filter((row) => allowed.has(row.organization_id))
        .map((row) => ({
          source_organization_id: row.organization_id,
          row_count: row.row_count,
        }))
        .sort((a, b) =>
          a.source_organization_id < b.source_organization_id ? -1 : 1,
        );
      const rowCount = schools.reduce((sum, s) => sum + s.row_count, 0);
      return {
        ...header,
        consistency: labelReport({
          ...LIVE_FACTS,
          rowCount,
          cappedAt: null,
          asOf,
        }),
        result: { shape: 'MINIMUM_AGGREGATE' as const, schools },
        meta: { consistency: 'LIVE_KEYSET' as const, complete_cohort: false },
      };
    }

    const limit = clampPageLimit(query.limit);
    const binding: CursorBinding = {
      principalId: caller.principalId,
      tenantId: caller.tenantId,
      // Scope is part of the binding: removing a school invalidates cursors.
      queryDigest: canonicalDigest({
        projection,
        version: version.version,
        organizationIds,
      }),
      consistency: 'LIVE_KEYSET',
    };
    const seekId = decodeBoundCursor(query.cursor, binding, now);
    const rows = await definition.readSource(this.prisma, {
      ...scope,
      take: limit + 1,
      seekId,
    });
    const page = toBoundPage(rows, limit, binding, now + LIVE_CURSOR_TTL_MS);
    return {
      ...header,
      consistency: labelReport({
        ...LIVE_FACTS,
        rowCount: page.data.length,
        cappedAt: page.meta.hasMore ? limit : null,
        asOf,
      }),
      result: {
        shape: 'NETWORK_PAGE' as const,
        rows: attributePageRows(page.data, authority),
      },
      meta: page.meta,
    };
  }
}
