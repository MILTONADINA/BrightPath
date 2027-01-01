import type { ConductPartition } from './conduct-disclosure.policy';

/**
 * FR-008 (BP-BLUEPRINT-0741-001) / US-60.3. Conduct access is partitioned by
 * purpose. A school-admin, group-root or guardian ROLE grants nothing; each
 * protected partition needs its exact current purpose grant for the same
 * principal, tenant and school. Ungranted partitions are not returned.
 */
export interface PurposeGrant {
  partition: ConductPartition;
  principalId: string;
  tenantId: string;
  organizationId: string;
  expiresAt: string | null;
  /** FR-032: the one record it reads; absent or null is the whole school. */
  incidentId?: string | null;
}

export interface PartitionRequest {
  /** The record being read; without it no record grant counts. */
  incidentId?: string | null;
  principalId: string;
  tenantId: string;
  organizationId: string;
  requested: readonly ConductPartition[];
  grants: readonly PurposeGrant[];
  at: Date;
}

export interface PartitionDecision {
  granted: ConductPartition[];
  denied: ConductPartition[];
}

function isCurrentGrant(
  grant: PurposeGrant,
  request: PartitionRequest,
  partition: ConductPartition,
): boolean {
  return (
    grant.partition === partition &&
    (grant.incidentId == null || grant.incidentId === request.incidentId) &&
    grant.principalId === request.principalId &&
    grant.tenantId === request.tenantId &&
    grant.organizationId === request.organizationId &&
    (grant.expiresAt === null ||
      Date.parse(grant.expiresAt) > request.at.getTime())
  );
}

/** Return only the partitions the principal holds an exact current grant for. */
export function resolvePartitionAccess(
  request: PartitionRequest,
): PartitionDecision {
  const decision: PartitionDecision = { granted: [], denied: [] };
  for (const partition of request.requested) {
    const held = request.grants.some((g) =>
      isCurrentGrant(g, request, partition),
    );
    (held ? decision.granted : decision.denied).push(partition);
  }
  return decision;
}
