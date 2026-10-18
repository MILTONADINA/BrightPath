import { ForbiddenException } from '@nestjs/common';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopedCalendarEventMutation } from './calendar-event-access.helper';

export interface CalendarEventUpdateCaller {
  userId: string;
  roles: AppRole[];
  organizationScope: ActorOrganizationScope;
}

const TENANT_WIDE_EVENT_EDITORS = new Set<AppRole>([
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
]);

const SELF_EVENT_EDITORS = new Set<AppRole>([APP_ROLES.TEACHER, APP_ROLES.HOD]);

/** Leadership may edit tenant events; teachers/HODs may edit only their own. */
export async function assertCanUpdateCalendarEvent(
  prisma: PrismaService,
  eventId: string,
  tenantId: string,
  caller: CalendarEventUpdateCaller | undefined,
): Promise<void> {
  if (!caller) {
    throw new ForbiddenException('You cannot update calendar events');
  }
  if (
    !caller.roles.some(
      (role) =>
        TENANT_WIDE_EVENT_EDITORS.has(role) || SELF_EVENT_EDITORS.has(role),
    )
  ) {
    throw new ForbiddenException('You cannot update calendar events');
  }
  const event = await assertScopedCalendarEventMutation(
    prisma,
    eventId,
    tenantId,
    caller.organizationScope,
  );
  if (caller.roles.some((role) => TENANT_WIDE_EVENT_EDITORS.has(role))) return;
  if (event.created_by !== caller.userId) {
    throw new ForbiddenException('You can only update events you created');
  }
}
