import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  scopeCoversRecordOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

export type CalendarEventScope = ActorOrganizationScope;

/** School-scoped readers may see their schools plus tenant-wide shared events. */
export function assertCalendarEventReadScope(
  scope: CalendarEventScope,
  organizationId: string | null | undefined,
): void {
  if (!scopeCoversRecordOrganization(scope, organizationId)) {
    throw new ForbiddenException('Calendar event belongs to another school');
  }
}

/** Writes need concrete authority over the event's owning school. */
export function assertCalendarEventWriteScope(
  scope: CalendarEventScope,
  organizationId: string | null | undefined,
): void {
  assertScopeCoversOrganization(scope, organizationId, 'the event school');
}

export async function assertScopedCalendarEventMutation(
  prisma: PrismaService,
  eventId: string,
  tenantId: string,
  scope: CalendarEventScope,
) {
  const event = await prisma.calendar_events.findFirst({
    where: { id: eventId, tenant_id: tenantId },
    select: { id: true, organization_id: true, created_by: true },
  });
  if (!event) throw new NotFoundException('Calendar event not found');
  assertCalendarEventWriteScope(scope, event.organization_id);
  return event;
}
