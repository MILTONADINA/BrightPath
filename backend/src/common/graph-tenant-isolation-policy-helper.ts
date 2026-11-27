/**
 * BPA-TENANT-ISOLATION D2 - policy-input and target-contract boundary
 * (non-activating).
 *
 * One import point for the pure verdicts feature 37 already owns. This module
 * re-exports or thinly composes them; it duplicates no rule. It has no I/O of
 * its own: no Prisma client, no Nest provider, no clock (callers pass `now`),
 * no network. It enables no route, navigation item, SDK operation or job and
 * grants no authority by itself. Role labels, rank and wildcards never create
 * authority here: every composed verdict is deny-by-default.
 *
 * Note: some source modules import `Logger` (support elevation, audit
 * integrity), `DomainException` (page cursors) or `Prisma.Decimal` (cohort
 * totals) at module load. Only their pure functions and types are exported
 * from here; the async, logging or throwing helpers stay with their owners.
 *
 * Spec: features/feature-37-tenant-isolation.md. Verdict owners per row:
 * - FR-001 audit search scope, redaction before pagination/count:
 *     audit/audit-search-snapshot.service.ts (query predicate); paging verdicts
 *     from common/page-consistency.helper.ts; read throttle from
 *     common/tenant-isolation-throttle.ts.
 * - FR-002 operator denied school content, control-plane facts only:
 *     common/platform-operator-content-routes.ts -> operatorRouteVerdict.
 * - FR-003 support without purpose/scope/elevation denied; tampered event
 *     denies read and export: principal/support-elevation-policy.helper.ts
 *     and audit/audit-integrity-verdict.helper.ts (evaluatePageIntegrity).
 * - FR-004 labels and client guards never authorize a service-role query:
 *     common/capabilities/tenant-isolation.capabilities.ts ->
 *     tenantIsolationCapabilityGranted (no role input exists).
 * - FR-005 RLS USING/WITH CHECK under real roles: migration and RLS tests;
 *     no pure verdict here.
 * - FR-006 guard bypass denied by NestJS: route guards and service
 *     predicates; operatorRouteVerdict and cursor binding are the pure parts.
 * - FR-007 isolation mutation across file/event/job/provider/offline/export:
 *     isolation test suites; no pure verdict here.
 * - FR-008 declared page semantics, max 100, bound opaque cursors:
 *     common/page-consistency.helper.ts.
 * - FR-009 complete cohort only from one stable snapshot or typed restart:
 *     common/page-consistency.helper.ts (toBoundPage, assertSnapshotStable)
 *     -> pageClaimsCompleteCohort.
 * - FR-010 totals state cohort, currency and as-of; view/export parity:
 *     common/cohort-totals.helper.ts.
 * - FR-011 report state labels, never a masquerading complete cohort:
 *     reports/report-consistency.helper.ts.
 * - FR-012 minimum aggregate without resource authority; attributed network
 *     projection; removing a school removes it: reports/network-projection.helper.ts.
 * - FR-013 exceptional support access contract: principal/support-elevation-policy.helper.ts.
 * - FR-014 row disabled in FIRST_SCHOOL_PORTAL_V1 (LB-06-F09):
 *     SUPPORT_ELEVATION_ENABLED = false -> tenantIsolationSupportElevationVerdict
 *     cannot be told the row is enabled.
 */
import {
  OPERATOR_KEPT_ROUTES,
  PLATFORM_OPERATOR_ROUTE_DECISIONS,
  type OperatorRouteClass,
} from './platform-operator-content-routes';
import {
  TENANT_ISOLATION_CAPABILITIES,
  TENANT_ISOLATION_CAPABILITY_STATE,
} from './capabilities/tenant-isolation.capabilities';
import type { PageMeta } from './page-consistency.helper';
import {
  evaluateSupportElevation,
  SUPPORT_ELEVATION_ENABLED,
  type CrossTenantReadAttempt,
  type ElevationDecision,
  type SupportElevation,
} from '../principal/support-elevation-policy.helper';

// ------------------------------------------------------------ re-exports

export {
  PAGE_LIMIT_DEFAULT,
  PAGE_LIMIT_MAX,
  LIVE_CURSOR_TTL_MS,
  clampPageLimit,
  canonicalDigest,
  encodeBoundCursor,
  decodeBoundCursor,
  assertSnapshotStable,
  toBoundPage,
  type PageConsistency,
  type CursorBinding,
  type PageMeta,
} from './page-consistency.helper';
export {
  totalsByCurrency,
  stateCohortTotals,
  currencyParityMismatches,
  type MoneyRow,
  type CurrencyTotal,
  type CohortStatement,
} from './cohort-totals.helper';
export {
  labelReport,
  withholdsRows,
  type ReportConsistencyLabel,
  type ReportRunFacts,
  type ReportConsistency,
} from '../reports/report-consistency.helper';
export {
  projectNetwork,
  attributePageRows,
  minimumAggregateOnly,
  type ResourceAuthority,
  type ProjectionAuthority,
  type ProjectionSourceRow,
  type NetworkProjection,
} from '../reports/network-projection.helper';
export {
  SUPPORT_ELEVATION_ENABLED,
  SUPPORT_ACCESS_ELEVATE_CAPABILITY,
  type SupportElevation,
  type CrossTenantReadAttempt,
  type ElevationDecision,
  type ElevationDenialReason,
} from '../principal/support-elevation-policy.helper';
export {
  evaluatePageIntegrity,
  type AuditIntegrityStatus,
  type AuditIntegrityVerdict,
  type AuditPageIntegrityDecision,
} from '../audit/audit-integrity-verdict.helper';
export {
  PLATFORM_OPERATOR_ROUTE_DECISIONS,
  OPERATOR_DENIED_ROUTES,
  OPERATOR_KEPT_ROUTES,
  type OperatorRouteClass,
  type OperatorRouteDecision,
} from './platform-operator-content-routes';
export {
  TENANT_ISOLATION_CAPABILITIES,
  TENANT_ISOLATION_CAPABILITY_STATE,
  reportViewCapability,
  grantedTenantIsolationCapabilities,
  type TenantIsolationCapabilityState,
} from './capabilities/tenant-isolation.capabilities';

// ------------------------------------------------------ composed verdicts

/**
 * FR-013 / FR-014: the support-elevation decision with the row's enablement
 * pinned to SUPPORT_ELEVATION_ENABLED. Callers cannot pass `enabled`, so while
 * FR-014 is disabled every attempt answers ROW_DISABLED, even a complete,
 * approved, unexpired elevation.
 */
export function tenantIsolationSupportElevationVerdict(
  attempt: CrossTenantReadAttempt,
  elevation: SupportElevation | null,
  nowMs: number,
): ElevationDecision {
  return evaluateSupportElevation(
    attempt,
    elevation,
    nowMs,
    SUPPORT_ELEVATION_ENABLED,
  );
}

export interface OperatorRouteVerdict {
  operator: 'KEPT' | 'DENIED';
  /** UNCLASSIFIED: the route is absent from the closed classification. */
  class: OperatorRouteClass | 'UNCLASSIFIED';
}

/**
 * FR-002: the platform operator keeps only a classified CONTROL_PLANE route.
 * SCHOOL_CONTENT, AMBIGUOUS and any route missing from the closed list are
 * DENIED (deny by default).
 */
export function operatorRouteVerdict(
  controller: string,
  handler: string,
): OperatorRouteVerdict {
  const decision = PLATFORM_OPERATOR_ROUTE_DECISIONS.find(
    (d) => d.controller === controller && d.handler === handler,
  );
  if (!decision) return { operator: 'DENIED', class: 'UNCLASSIFIED' };
  const kept =
    decision.class === 'CONTROL_PLANE' &&
    OPERATOR_KEPT_ROUTES.includes(decision);
  return { operator: kept ? 'KEPT' : 'DENIED', class: decision.class };
}

/**
 * FR-009: a page may claim a complete cohort only when it is a SNAPSHOT page
 * that carries its bound cohort. A LIVE_KEYSET or STATIC_BOUNDED page never
 * does, whatever its `complete_cohort` flag says.
 */
export function pageClaimsCompleteCohort(
  meta: Pick<PageMeta, 'consistency' | 'cohort' | 'complete_cohort'>,
): boolean {
  return (
    meta.consistency === 'SNAPSHOT' &&
    meta.cohort !== undefined &&
    meta.complete_cohort === true
  );
}

/**
 * FR-004 / OWNER-GRANT-001: a capability counts only when it is listed in the
 * caller's explicit grants AND its catalogue state is not DISABLED. There is
 * no role-label input: a label can never stand in for a grant. The support
 * capability is DISABLED and never counts; a wildcard never matches.
 */
export function tenantIsolationCapabilityGranted(
  capability: string,
  grants: readonly string[],
): boolean {
  if (capability === TENANT_ISOLATION_CAPABILITIES.SUPPORT_ACCESS_ELEVATE) {
    return false;
  }
  // A wildcard is never a capability id, so it can never be granted.
  if (capability.includes('*')) return false;
  const stateKey = capability.startsWith(
    TENANT_ISOLATION_CAPABILITIES.REPORT_VIEW_PREFIX,
  )
    ? TENANT_ISOLATION_CAPABILITIES.REPORT_VIEW_PREFIX
    : capability;
  const state = TENANT_ISOLATION_CAPABILITY_STATE[stateKey];
  if (state === undefined || state === 'DISABLED') return false;
  return grants.includes(capability);
}
