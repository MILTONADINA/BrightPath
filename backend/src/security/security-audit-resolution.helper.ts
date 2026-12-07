import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const auditEventNotFound = () => new NotFoundException('Audit event not found');

/**
 * INV-TENANCY-035 (AZ-010): an audit event belongs to the school of its
 * subject user's profile. Only a tenant-wide authorizing row may resolve an
 * unattributable event; a scope that does not cover the school receives the
 * same not-found as an unknown id, so foreign rows are neither changed nor
 * confirmed. A missing scope fails closed.
 */
async function assertAuditEventInScope(
  prisma: PrismaService,
  tenantId: string,
  eventId: string,
  scope: ActorOrganizationScope | undefined,
): Promise<void> {
  const event = await prisma.security_audit_events.findFirst({
    where: { id: eventId, tenant_id: tenantId },
    select: { user_id: true },
  });
  if (!event) throw auditEventNotFound();
  if (scope?.tenantWide) return;
  const subject = event.user_id
    ? await prisma.profiles.findFirst({
        where: { id: event.user_id, tenant_id: tenantId },
        select: { organization_id: true },
      })
    : null;
  const school = subject?.organization_id ?? null;
  if (!school || !(scope?.organizationIds ?? []).includes(school)) {
    throw auditEventNotFound();
  }
}

/** Claim only an unresolved event; later callers receive first provenance. */
export async function resolveSecurityAuditEvent(
  prisma: PrismaService,
  tenantId: string,
  callerId: string,
  eventId: string,
  scope: ActorOrganizationScope | undefined,
) {
  await assertAuditEventInScope(prisma, tenantId, eventId, scope);
  const resolvedAt = new Date();
  await prisma.security_audit_events.updateMany({
    where: {
      id: eventId,
      tenant_id: tenantId,
      OR: [{ resolved: false }, { resolved: null }],
    },
    data: { resolved: true, resolved_at: resolvedAt, resolved_by: callerId },
  });

  const event = await prisma.security_audit_events.findFirst({
    where: { id: eventId, tenant_id: tenantId },
  });
  if (!event) throw auditEventNotFound();
  return event;
}
