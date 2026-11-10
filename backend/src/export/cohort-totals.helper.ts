import { createHash } from 'node:crypto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * BPB-API-COHORT-EXPORT US-52.1, FR-001, FR-002 (BP-BLUEPRINT-0395-001).
 *
 * FR-001: the tenant and school/leaf predicates are part of the query `where`, built
 * BEFORE any take/skip/cursor and BEFORE the count, so an inaccessible row can affect
 * neither the items nor the total. No post-fetch filter exists in this module.
 *
 * FR-002 and O-52-3 (DECIDED: SNAPSHOT only): a page amount is labelled as a page
 * amount; a figure that claims completeness is the cohort total of one frozen snapshot
 * with its scope digest and as-of version. A live list carries no cohort total at all.
 */

export const LIST_PAGE_MAX = 100;
export const LIST_PAGE_DEFAULT = 25;

/** Tenant + leaf predicate for a table whose organization_id is required. */
export function cohortScopeWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): { tenant_id: string; organization_id?: { in: string[] } } {
  if (!tenantId) throw new Error('tenant scope is required');
  if (scope.tenantWide) return { tenant_id: tenantId };
  return {
    tenant_id: tenantId,
    organization_id: { in: [...scope.organizationIds] },
  };
}

/** Stable digest of the scope the count was taken under (no identifiers leak from it). */
export function cohortScopeDigest(
  tenantId: string,
  scope: ActorOrganizationScope,
  filters: Record<string, unknown> = {},
): string {
  const payload = JSON.stringify({
    tenant: tenantId,
    tenant_wide: scope.tenantWide,
    leaves: [...scope.organizationIds].sort(),
    filters: Object.keys(filters)
      .sort()
      .map((k) => [k, filters[k]]),
  });
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}

export function clampPageSize(requested: number | undefined): number {
  if (requested === undefined || !Number.isFinite(requested)) {
    return LIST_PAGE_DEFAULT;
  }
  return Math.min(Math.max(Math.trunc(requested), 1), LIST_PAGE_MAX);
}

export type ListCompleteness = 'LIVE' | 'SNAPSHOT';

/** One money amount labelled with its currency; amounts of different currencies are never summed. */
export interface LabelledAmount {
  label: 'PAGE_AMOUNT' | 'COHORT_TOTAL';
  currency: string;
  amount: string;
}

export interface CohortTotalsEnvelope {
  page_count: number;
  completeness: ListCompleteness;
  cohort_total: number | null;
  as_of: string | null;
  scope_digest: string;
  page_amounts?: LabelledAmount[];
  cohort_amounts?: LabelledAmount[] | null;
  next_cursor: string | null;
}

export interface CohortTotalsInput {
  pageCount: number;
  scopeDigest: string;
  nextCursor: string | null;
  snapshot?: { cohortTotal: number; asOf: Date } | null;
  pageAmounts?: Array<{ currency: string; amount: string }>;
  cohortAmounts?: Array<{ currency: string; amount: string }> | null;
}

/**
 * FR-002: build the labelled envelope. Without a frozen snapshot the list is LIVE and
 * `cohort_total` is null (never the page count); with one it is SNAPSHOT and the total
 * carries its as-of version. Money is labelled per currency and never summed across.
 */
export function buildCohortTotalsEnvelope(
  input: CohortTotalsInput,
): CohortTotalsEnvelope {
  assertSingleAmountPerCurrency(input.pageAmounts ?? []);
  const snapshot = input.snapshot ?? null;
  const envelope: CohortTotalsEnvelope = {
    page_count: input.pageCount,
    completeness: snapshot ? 'SNAPSHOT' : 'LIVE',
    cohort_total: snapshot ? snapshot.cohortTotal : null,
    as_of: snapshot ? snapshot.asOf.toISOString() : null,
    scope_digest: input.scopeDigest,
    next_cursor: input.nextCursor,
  };
  if (input.pageAmounts) {
    envelope.page_amounts = input.pageAmounts.map((a) => ({
      label: 'PAGE_AMOUNT',
      currency: a.currency,
      amount: a.amount,
    }));
  }
  if (input.cohortAmounts !== undefined) {
    assertSingleAmountPerCurrency(input.cohortAmounts ?? []);
    envelope.cohort_amounts =
      snapshot && input.cohortAmounts
        ? input.cohortAmounts.map((a) => ({
            label: 'COHORT_TOTAL',
            currency: a.currency,
            amount: a.amount,
          }))
        : null;
  }
  return envelope;
}

function assertSingleAmountPerCurrency(
  amounts: ReadonlyArray<{ currency: string }>,
): void {
  const seen = new Set<string>();
  for (const a of amounts) {
    if (!/^[A-Z]{3}$/.test(a.currency)) {
      throw new Error('amount currency must be an ISO 4217 code');
    }
    if (seen.has(a.currency)) {
      throw new Error('one labelled amount per currency');
    }
    seen.add(a.currency);
  }
}

/**
 * FR-001 count-leak guard for the legacy Supabase list path: a scoped caller with no
 * school matches nothing, never the whole tenant.
 */
export function supabaseLeafFilter(
  scope: ActorOrganizationScope | undefined,
): { kind: 'ALL' } | { kind: 'IN'; ids: string[] } | { kind: 'NONE' } {
  if (!scope) return { kind: 'NONE' };
  if (scope.tenantWide) return { kind: 'ALL' };
  if (scope.organizationIds.length === 0) return { kind: 'NONE' };
  return { kind: 'IN', ids: [...scope.organizationIds] };
}
