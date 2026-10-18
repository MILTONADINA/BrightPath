import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';
import { CALENDAR_EVENT_WRITE_ROLES } from './calendar-event-policy.roles';

/** Internal academic events may be tenant-wide; actor-created events may not. */
export async function calendarEventOrganizationId(
  prisma: PrismaService,
  tenantId: string,
  actorUserId?: string,
): Promise<string | null> {
  if (!actorUserId) return null;
  return resolveActorCapabilityOrganizationId(
    prisma,
    tenantId,
    actorUserId,
    CALENDAR_EVENT_WRITE_ROLES,
  );
}
