import type { AppRole } from '../../auth/app-roles';
import type { ActorRoleRow } from '../organization-scope.helper';

/**
 * Feature 15 (BPA-DURABLE-PROCESS) capability vocabulary for audit facts and
 * durable job leases (FR-002, FR-003, FR-005; US-15.1, US-15.2).
 *
 * Capabilities are the authority; role labels only map onto them through the
 * grant table below. OWNER-GRANT-001 (who holds which capability) is
 * UNDECIDED, so every grant list is EMPTY: each capability is denied for every
 * caller until the owner decision lands and a reviewed change fills a list.
 * Never widen a list here to make a test or a screen pass.
 */
export const DURABLE_PROCESS_AUDIT_CAPABILITIES = {
  /** GET /platform/audit/integrity: verify one tenant's chain over a range. */
  INTEGRITY_VERIFY: 'audit.integrity.verify',
  /** GET /audit/events as a platform operator (metadata only). */
  EVENTS_SEARCH_OPERATOR: 'audit.events.search.operator',
  /** GET /audit/events as a school administrator for their own school. */
  EVENTS_SEARCH_SCHOOL: 'audit.events.search.school',
  /**
   * Legacy POST /audit-logs client telemetry. The spec allows this route only
   * as a separately catalogued, clearly labelled telemetry class that never
   * enters audit_facts; no catalogue entry exists yet, so it stays disabled.
   */
  CLIENT_TELEMETRY_RECORD: 'audit.client_telemetry.record',
  /** Resume an expired durable-job lease generation (worker identity). */
  JOB_LEASE_RECOVER: 'job.lease.recover',
} as const;

export type DurableProcessAuditCapability =
  (typeof DURABLE_PROCESS_AUDIT_CAPABILITIES)[keyof typeof DURABLE_PROCESS_AUDIT_CAPABILITIES];

/**
 * Deny-by-default grant table (OWNER-GRANT-001 undecided). A grant entry names
 * the roles that hold the capability AND whether the row must be global
 * (organization_id NULL, platform operator) or school-scoped.
 */
export interface DurableProcessAuditGrant {
  roles: readonly AppRole[];
  scope: 'GLOBAL_OPERATOR' | 'SCHOOL';
}

export const DURABLE_PROCESS_AUDIT_GRANTS: Readonly<
  Record<DurableProcessAuditCapability, DurableProcessAuditGrant>
> = {
  'audit.integrity.verify': { roles: [], scope: 'GLOBAL_OPERATOR' },
  'audit.events.search.operator': { roles: [], scope: 'GLOBAL_OPERATOR' },
  'audit.events.search.school': { roles: [], scope: 'SCHOOL' },
  'audit.client_telemetry.record': { roles: [], scope: 'SCHOOL' },
  'job.lease.recover': { roles: [], scope: 'GLOBAL_OPERATOR' },
};

/**
 * True only when one of the caller's role rows is granted the capability in
 * the grant's scope. For SCHOOL grants, `organizationId` (when given) must be
 * the row's own school: a tenant-wide or sibling-school row never stands in.
 */
export function holdsDurableProcessAuditCapability(
  capability: DurableProcessAuditCapability,
  rows: readonly ActorRoleRow[],
  organizationId?: string,
  grants: Readonly<
    Record<DurableProcessAuditCapability, DurableProcessAuditGrant>
  > = DURABLE_PROCESS_AUDIT_GRANTS,
): boolean {
  const grant = grants[capability];
  if (!grant || grant.roles.length === 0) return false;
  return rows.some((row) => {
    if (!(grant.roles as readonly string[]).includes(row.role)) return false;
    if (grant.scope === 'GLOBAL_OPERATOR') return row.organization_id == null;
    if (row.organization_id == null) return false;
    return (
      organizationId === undefined || row.organization_id === organizationId
    );
  });
}
