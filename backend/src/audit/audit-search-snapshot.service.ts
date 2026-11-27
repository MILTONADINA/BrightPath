import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AuditSearchService,
  buildAuditSearchWhere,
  type AuditSearchCaller,
  type AuditSearchScope,
} from './audit-search.service';
import {
  AUDIT_SEARCH_ORDER_DIGEST,
  AUDIT_SNAPSHOT_TTL_MS,
  boundToAsOf,
  canonicalFilters,
  intentReused,
  scopeDigest,
  snapshotNotFound,
  snapshotRequestDigest,
  toSnapshotView,
  type AuditSearchFilters,
} from './audit-snapshot-query.helper';
import {
  AUDIT_INTEGRITY_VERDICT_SOURCE,
  type AuditIntegrityVerdictSource,
} from './audit-integrity-verdict.helper';
import {
  LIVE_CURSOR_TTL_MS,
  assertSnapshotStable,
  canonicalDigest,
  clampPageLimit,
  decodeBoundCursor,
  snapshotExpired,
  toBoundPage,
  type CursorBinding,
} from '../common/page-consistency.helper';
import { finalizeAuditSearchPage } from './audit-search-read-audit.helper';
import {
  fetchAuditSearchRows,
  resolveSnapshotLeaf,
} from './audit-search-page.helper';

/** A caller plus the principal id every cursor and snapshot is bound to. */
export interface BoundAuditSearchCaller extends AuditSearchCaller {
  principalId: string;
}

export type AuditSearchPageQuery = AuditSearchFilters & {
  limit?: number;
  cursor?: string;
  snapshot_id?: string;
};

/**
 * Feature 37 FR-001 / FR-008 / FR-009: GET /audit/search (LIVE_KEYSET or
 * SNAPSHOT pages) and POST /audit/search/snapshots. Every predicate comes from
 * buildAuditSearchWhere (tenant + school, or the operator control-plane
 * allowlist) and is applied inside the query before paging and counting.
 */
@Injectable()
export class AuditSearchSnapshotService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly search: AuditSearchService,
    @Inject(AUDIT_INTEGRITY_VERDICT_SOURCE)
    private readonly integrity: AuditIntegrityVerdictSource,
  ) {}

  async createSnapshot(
    caller: BoundAuditSearchCaller,
    body: AuditSearchFilters & { intent_id: string },
  ) {
    const scope = await this.search.resolveScope(caller);
    const filters = canonicalFilters(body);
    const where = buildAuditSearchWhere(scope, filters);
    const digest = snapshotRequestDigest(filters, scope);
    const prior = await this.prisma.audit_search_snapshots.findUnique({
      where: {
        principal_id_intent_id: {
          principal_id: caller.principalId,
          intent_id: body.intent_id,
        },
      },
    });
    if (prior) {
      if (prior.request_digest !== digest) throw intentReused();
      return toSnapshotView(prior);
    }
    const leaf = await resolveSnapshotLeaf(this.prisma, scope, where);
    if (!scope.operator && !leaf?.organization_id) {
      // ADR-006: a school snapshot binds a leaf organization; never a wildcard.
      throw new ForbiddenException('No school scope authorizes this snapshot');
    }
    const asOf = new Date();
    const cohortCount = await this.prisma.audit_logs.count({
      where: boundToAsOf(where, asOf),
    });
    const row = await this.prisma.audit_search_snapshots.create({
      data: {
        tenant_id: scope.operator ? null : scope.tenantId,
        scope_kind: scope.operator ? 'PLATFORM_CONTROL_PLANE' : 'SCHOOL',
        organization_id: leaf?.organization_id ?? null,
        school_id: leaf?.id ?? null,
        principal_id: caller.principalId,
        intent_id: body.intent_id,
        request_digest: digest,
        filter: filters as Prisma.InputJsonValue,
        filter_digest: canonicalDigest(filters),
        scope_digest: scopeDigest(scope),
        order_digest: AUDIT_SEARCH_ORDER_DIGEST,
        as_of: asOf,
        expires_at: new Date(asOf.getTime() + AUDIT_SNAPSHOT_TTL_MS),
        cohort_count: cohortCount,
      },
    });
    return toSnapshotView(row);
  }

  async page(caller: BoundAuditSearchCaller, query: AuditSearchPageQuery) {
    const scope = await this.search.resolveScope(caller);
    const limit = clampPageLimit(query.limit);
    const now = Date.now();
    if (query.snapshot_id) {
      return this.snapshotPage(caller, scope, query, limit, now);
    }
    const filters = canonicalFilters(query);
    const where = buildAuditSearchWhere(scope, filters);
    const binding: CursorBinding = {
      principalId: caller.principalId,
      tenantId: scope.tenantId,
      queryDigest: snapshotRequestDigest(filters, scope),
      consistency: 'LIVE_KEYSET',
    };
    const seek = decodeBoundCursor(query.cursor, binding, now);
    const rows = await fetchAuditSearchRows(this.prisma, where, limit, seek);
    const page = toBoundPage(rows, limit, binding, now + LIVE_CURSOR_TTL_MS);
    return finalizeAuditSearchPage(
      { prisma: this.prisma, integrity: this.integrity },
      { scope, principalId: caller.principalId, binding, page },
    );
  }

  private async snapshotPage(
    caller: BoundAuditSearchCaller,
    scope: AuditSearchScope,
    query: AuditSearchPageQuery,
    limit: number,
    now: number,
  ) {
    const snapshot = await this.prisma.audit_search_snapshots.findFirst({
      where: {
        id: query.snapshot_id,
        principal_id: caller.principalId,
        tenant_id: scope.operator ? null : scope.tenantId,
      },
    });
    if (!snapshot) throw snapshotNotFound();
    // Authority changed since the snapshot was made: typed restart, no rows.
    if (snapshot.scope_digest !== scopeDigest(scope)) throw snapshotExpired();
    if (snapshot.expires_at.getTime() <= now) throw snapshotExpired();
    const filters = canonicalFilters(
      snapshot.filter as unknown as AuditSearchFilters,
    );
    const where = boundToAsOf(
      buildAuditSearchWhere(scope, filters),
      snapshot.as_of,
    );
    const binding: CursorBinding = {
      principalId: caller.principalId,
      tenantId: scope.tenantId,
      queryDigest: snapshot.request_digest,
      consistency: 'SNAPSHOT',
      snapshotId: snapshot.id,
    };
    const seek = decodeBoundCursor(query.cursor, binding, now);
    const live = await this.prisma.audit_logs.count({ where });
    assertSnapshotStable(snapshot, live, now);
    const rows = await fetchAuditSearchRows(this.prisma, where, limit, seek);
    const page = toBoundPage(
      rows,
      limit,
      binding,
      snapshot.expires_at.getTime(),
      {
        total: snapshot.cohort_count,
        as_of: snapshot.as_of.toISOString(),
        snapshot_id: snapshot.id,
      },
    );
    return finalizeAuditSearchPage(
      { prisma: this.prisma, integrity: this.integrity },
      { scope, principalId: caller.principalId, binding, page },
    );
  }
}
