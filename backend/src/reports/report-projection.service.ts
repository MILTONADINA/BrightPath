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
import { projectNetwork, type ResourceAuthority } from './network-projection.helper';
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

/**
 * Feature 37 FR-011 / FR-012 (BP-REPORT-VIEW-001): one bounded, authorized
 * projection per request, labelled with its consistency, cohort and as-of.
 * Rows are LIVE_KEYSET pages bounded by as-of; a projection never claims a
 * complete exact cohort unless it is a SNAPSHOT (none are offered yet).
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
    const limit = clampPageLimit(query.limit);
    const now = Date.now();
    const organizationIds = [...new Set(caller.organizationIds)].sort();
    const binding: CursorBinding = {
      principalId: caller.principalId,
      tenantId: caller.tenantId,
      // Scope is part of the binding: removing a school invalidates cursors.
      queryDigest: canonicalDigest({ projection, version: version.version, organizationIds }),
      consistency: 'LIVE_KEYSET',
    };
    const seekId = decodeBoundCursor(query.cursor, binding, now);
    const asOf = new Date(now);
    const scope = { tenantId: caller.tenantId, organizationIds, asOf };
    const rows = await definition.readSource(this.prisma, {
      ...scope,
      take: limit + 1,
      seekId,
    });
    const page = toBoundPage(rows, limit, binding, now + LIVE_CURSOR_TTL_MS);
    const projected = projectNetwork(
      page.data,
      {
        tenantId: caller.tenantId,
        authorizedOrganizationIds: organizationIds,
        resourceAuthorities: caller.resourceAuthorities,
      },
      definition.requiredAuthority,
    );
    const consistency = labelReport({
      consistency: 'LIVE_KEYSET',
      rowCount: page.data.length,
      cappedAt: page.meta.hasMore ? limit : null,
      sourceChanged: false,
      scopeChanged: false,
      timedOut: false,
      estimated: false,
      asOf,
    });
    return {
      projection,
      version: version.version,
      rule_version: version.rule_version,
      consistency,
      cohort: `Authorized ${projection} rows in ${organizationIds.length} school(s) as of ${consistency.as_of}`,
      result: projected,
      meta: page.meta,
    };
  }
}
