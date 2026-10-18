import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Claim only an unresolved event; later callers receive first provenance. */
export async function resolveSecurityAuditEvent(
  prisma: PrismaService,
  tenantId: string,
  callerId: string,
  eventId: string,
) {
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
  if (!event) throw new NotFoundException('Audit event not found');
  return event;
}
