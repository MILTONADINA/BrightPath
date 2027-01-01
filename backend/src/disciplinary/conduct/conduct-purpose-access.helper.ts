import { createHash } from 'crypto';
import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../../common/organization-scope.helper';
import { conductPurposeCapability } from '../../common/capabilities/conduct-due-process.capabilities';
import {
  CONDUCT_PARTITIONS,
  type ConductPartition,
} from './conduct-disclosure.policy';
import {
  type PartitionDecision,
  type PurposeGrant,
  resolvePartitionAccess,
} from './conduct-partition-grant.policy';

/**
 * Shared purpose-grant access for the feature 60 conduct reads (FR-008,
 * FR-005, FR-021). A role grants nothing: a protected partition is disclosed
 * only with an exact current purpose grant held by the same principal in the
 * same tenant and school leaf. Denials are logged with the operation id, the
 * purpose, the denial class and a hashed case reference only.
 */

/** Grants are a small per-principal set; the read is explicitly bounded. */
export const MAX_GRANT_ROWS = 100;

const GRANT_SELECT = {
  partition: true,
  principal_id: true,
  tenant_id: true,
  organization_id: true,
  expires_at: true,
  behavior_incident_id: true,
} as const;

const KNOWN_PARTITIONS = new Set<string>(CONDUCT_PARTITIONS);

interface GrantRow {
  partition: string;
  principal_id: string;
  tenant_id: string;
  organization_id: string;
  expires_at: Date | null;
  behavior_incident_id: string | null;
}

function toPurposeGrant(row: GrantRow): PurposeGrant | null {
  // An unknown partition label never maps onto a real partition.
  if (!KNOWN_PARTITIONS.has(row.partition)) return null;
  return {
    partition: row.partition as ConductPartition,
    principalId: row.principal_id,
    tenantId: row.tenant_id,
    organizationId: row.organization_id,
    expiresAt: row.expires_at ? row.expires_at.toISOString() : null,
    incidentId: row.behavior_incident_id ?? null,
  };
}

/**
 * Live grants only, scoped before the bound so history cannot crowd them out.
 * The policy repeats expiry checks at disclosure time; no grant is cached.
 */
export async function loadPrincipalGrants(
  prisma: Pick<PrismaService, 'conduct_purpose_grants'>,
  tenantId: string,
  principalId: string,
  organizationId: string | readonly string[],
  at: Date = new Date(),
): Promise<PurposeGrant[]> {
  const rows = await prisma.conduct_purpose_grants.findMany({
    where: {
      tenant_id: tenantId,
      principal_id: principalId,
      organization_id:
        typeof organizationId === 'string'
          ? organizationId
          : { in: [...organizationId] },
      withdrawals: { none: {} },
      OR: [{ expires_at: null }, { expires_at: { gt: at } }],
    },
    select: GRANT_SELECT,
    orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
    take: MAX_GRANT_ROWS,
  });
  return rows
    .map(toPurposeGrant)
    .filter((grant): grant is PurposeGrant => grant !== null);
}

/** Partitions granted and withheld for one record of a school leaf. */
export function decidePartitions(
  grants: readonly PurposeGrant[],
  principalId: string,
  tenantId: string,
  organizationId: string,
  at: Date,
  incidentId: string | null = null,
): PartitionDecision {
  return resolvePartitionAccess({
    incidentId,
    principalId,
    tenantId,
    organizationId,
    requested: [...CONDUCT_PARTITIONS],
    grants,
    at,
  });
}

/**
 * School leaves where the principal holds at least one current grant, limited
 * to the schools the caller's role rows authorize (ADR-006). A tenant-wide role
 * row adds no school: only a grant naming the leaf does.
 */
export function grantedSchoolLeaves(
  grants: readonly PurposeGrant[],
  scope: ActorOrganizationScope,
  principalId: string,
  tenantId: string,
  at: Date,
): string[] {
  const leaves = new Set<string>();
  for (const grant of grants) {
    const decision = decidePartitions(
      [grant],
      principalId,
      tenantId,
      grant.organizationId,
      at,
      grant.incidentId ?? null,
    );
    if (decision.granted.length === 0) continue;
    if (
      scope.tenantWide ||
      scope.organizationIds.includes(grant.organizationId)
    ) {
      leaves.add(grant.organizationId);
    }
  }
  return [...leaves].sort();
}

/**
 * The further incident filter the grants of these leaves need: none while every
 * grant is school-wide; else each school held school-wide, or the records named.
 */
export function grantedRecords(
  grants: readonly PurposeGrant[],
  leaves: readonly string[],
): Prisma.behavior_incidentsWhereInput {
  const held = grants.filter((g) => leaves.includes(g.organizationId));
  if (held.every((g) => g.incidentId == null)) return {};
  const whole = new Set(
    held.filter((g) => g.incidentId == null).map((g) => g.organizationId),
  );
  return {
    AND: [
      {
        OR: [
          { students: { organization_id: { in: [...whole] } } },
          ...held.flatMap((g) =>
            g.incidentId
              ? [
                  {
                    id: g.incidentId,
                    students: { organization_id: g.organizationId },
                  },
                ]
              : [],
          ),
        ],
      },
    ],
  };
}

/** Short one-way case reference for denial logs; never the id itself. */
export function hashedCaseReference(caseId: string): string {
  return createHash('sha256').update(caseId).digest('hex').slice(0, 16);
}

const denialLogger = new Logger('ConductAccess');

/** Log a conduct access denial (class only, hashed case reference). */
export function logConductDenial(
  operationId: string,
  purpose: ConductPartition | 'none',
  denialClass: string,
  caseId: string,
): void {
  denialLogger.warn(
    JSON.stringify({
      event: 'conduct.access.denied',
      operation: operationId,
      purpose,
      denial_class: denialClass,
      case_ref: hashedCaseReference(caseId),
    }),
  );
}

/**
 * Refuse a read without the exact purpose grant (403 PURPOSE_NOT_GRANTED). The
 * case exists in the caller's scope at this point, so a 403 leaks nothing a
 * 404 would hide.
 */
export function requirePurposeGrant(
  decision: PartitionDecision,
  partition: ConductPartition,
  operationId: string,
  caseId: string,
): void {
  if (decision.granted.includes(partition)) return;
  logConductDenial(operationId, partition, 'PURPOSE_NOT_GRANTED', caseId);
  throw new ForbiddenException({
    code: 'PURPOSE_NOT_GRANTED',
    capability: conductPurposeCapability(partition),
    message: 'This part of the case needs its own purpose grant',
  });
}

/**
 * One conduct case (a behaviour incident) predicated on the tenant AND the
 * caller's school leaves through the learner's school. Another tenant's or
 * school's case, a deleted case and an unknown id answer the same 404.
 */
export async function loadScopedCase(
  prisma: Pick<PrismaService, 'behavior_incidents'>,
  tenantId: string,
  scope: ActorOrganizationScope,
  caseId: string,
): Promise<{ id: string; organizationId: string; witnesses: string | null }> {
  const incident = await prisma.behavior_incidents.findFirst({
    where: {
      id: caseId,
      tenant_id: tenantId,
      deleted_at: null,
      students: {
        tenant_id: tenantId,
        deleted_at: null,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
    },
    select: {
      id: true,
      witnesses: true,
      students: { select: { organization_id: true } },
    },
  });
  if (!incident) throw new NotFoundException('Case not found');
  return {
    id: incident.id,
    organizationId: incident.students.organization_id,
    witnesses: incident.witnesses ?? null,
  };
}
