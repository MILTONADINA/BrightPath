import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { ACTIVITIES_OPERATOR_ROLES } from './activities-access';
import { redactActivityAuditChanges } from './activities-redaction.helper';
import type { LeafScope } from './activities-facts.port';

/** INV-TENANCY-002 / ADR-006: the caller's school leaf for an activity operation. */
export async function resolveLeafScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
): Promise<LeafScope> {
  const organizationId = await resolveActorCapabilityOrganizationId(
    prisma,
    tenantId,
    actorUserId,
    ACTIVITIES_OPERATOR_ROLES,
  );
  return { tenantId, organizationId };
}

/** Wrong tenant, wrong leaf and unknown id answer the same 404 (INV-AUTHZ-025). */
export async function findActivityInScope(
  prisma: PrismaService,
  scope: LeafScope,
  activityId: string,
): Promise<{ id: string }> {
  const activity = await prisma.extra_curricular_activities.findFirst({
    where: {
      id: activityId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: { id: true },
  });
  if (!activity) throw new NotFoundException('Activity not found');
  return activity;
}

/** Prisma P2002: a unique constraint (intent replay or a period race) fired. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export interface ActivityAuditInput {
  scope: LeafScope;
  actorUserId: string;
  action: string;
  resourceType: string;
  resourceId: string;
  status: 'success' | 'refused';
  changes?: Record<string, unknown>;
}

/**
 * Required audit fact (BP-AUDIT-WRITE-001). Callers pass a transaction client
 * for mutations so the audit row commits with the effect; refusals use the root
 * client. Changes are redacted (FR-010) before they are persisted.
 */
export async function writeActivityAudit(
  client: { audit_logs: Prisma.TransactionClient['audit_logs'] },
  input: ActivityAuditInput,
): Promise<void> {
  const safe = redactActivityAuditChanges(input.changes);
  await client.audit_logs.create({
    data: {
      tenant_id: input.scope.tenantId,
      user_id: input.actorUserId,
      action: input.action,
      resource_type: input.resourceType,
      resource_id: input.resourceId,
      school_id: input.scope.organizationId,
      status: input.status,
      changes: safe
        ? (JSON.parse(JSON.stringify(safe)) as Prisma.InputJsonObject)
        : undefined,
    },
  });
}
