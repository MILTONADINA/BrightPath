import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { BadRequestException } from '@nestjs/common';
import type { SearchResult, SearchService } from './search.service';

/** Allow-listed student statuses accepted as a Meilisearch filter clause. */
const STUDENT_STATUSES = new Set([
  'active',
  'enrolled',
  'suspended',
  'graduated',
  'withdrawn',
  'transferred',
]);

/** INV-AUTHZ-054: tenant + school scoping for Meilisearch filters and returned rows. */

export const escapeFilterValue = (v: string): string =>
  v.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

/** True when the caller holds no school and no tenant-wide authority: nothing may be searched. */
export const scopeMatchesNothing = (scope: ActorOrganizationScope): boolean =>
  !scope.tenantWide && scope.organizationIds.length === 0;

/** Filter clauses sent to the engine: tenant always, school IN [...] unless tenant-wide. */
export function scopedFilterClauses(
  tenantId: string,
  scope: ActorOrganizationScope,
): string[] {
  const clauses = [`tenant_id = "${escapeFilterValue(tenantId)}"`];
  if (!scope.tenantWide) {
    const ids = scope.organizationIds.map((id) => `"${escapeFilterValue(id)}"`);
    clauses.push(`organization_id IN [${ids.join(',')}]`);
  }
  return clauses;
}

export function emptySearchResult(query: string): SearchResult {
  return {
    hits: [],
    query,
    processingTimeMs: 0,
    limit: 0,
    offset: 0,
    estimatedTotalHits: 0,
  };
}

/**
 * Re-check on the rows returned (never trust the engine filter alone): keep a row only if it is in the
 * caller's tenant and, for a school-scoped caller, carries a school the caller holds. A row with no
 * school is dropped for a school-scoped caller (fail closed).
 */
export function keepScopedHits(
  result: SearchResult,
  tenantId: string,
  scope: ActorOrganizationScope,
): SearchResult {
  const hits = (result.hits ?? []).filter(
    (hit) =>
      hit.tenant_id === tenantId &&
      (scope.tenantWide ||
        (typeof hit.organization_id === 'string' &&
          scope.organizationIds.includes(hit.organization_id))),
  );
  const dropped = (result.hits ?? []).length - hits.length;
  return {
    ...result,
    hits,
    estimatedTotalHits: Math.max(0, (result.estimatedTotalHits ?? 0) - dropped),
  };
}

export async function scopedStudentSearch(
  svc: SearchService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: string,
  options?: { status?: string; limit?: number; offset?: number },
): Promise<SearchResult> {
  const clauses = scopedFilterClauses(tenantId, scope);
  if (options?.status) {
    if (!STUDENT_STATUSES.has(options.status)) {
      throw new BadRequestException(`Invalid status: ${options.status}`);
    }
    clauses.push(`current_status = "${escapeFilterValue(options.status)}"`);
  }
  if (scopeMatchesNothing(scope)) return emptySearchResult(query);
  const result = await svc.search(svc.INDEXES.STUDENTS, query, {
    filter: clauses.join(' AND '),
    limit: options?.limit,
    offset: options?.offset,
  });
  return keepScopedHits(result, tenantId, scope);
}

export async function scopedGlobalSearch(
  svc: SearchService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: string,
  limit: number,
) {
  const names = [
    svc.INDEXES.STUDENTS,
    svc.INDEXES.STAFF,
    svc.INDEXES.DOCUMENTS,
  ];
  const filter = scopedFilterClauses(tenantId, scope).join(' AND ');
  const [students, staff, documents] = scopeMatchesNothing(scope)
    ? names.map(() => emptySearchResult(query))
    : (
        await svc.multiSearch(
          names.map((indexName) => ({ indexName, query, filter, limit })),
        )
      ).map((r) => keepScopedHits(r, tenantId, scope));
  return { query, results: { students, staff, documents } };
}
