import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  alumniStudentScopeWhere,
  assertAlumniInScope,
  eventOrganizationId,
  eventOrganizerScopeWhere,
  requireAlumniScope,
} from './alumni-organization-scope.helper';
import {
  ALUMNI_EVENT_REGISTRATION_LIVE_SELECT,
  registerForEventTx,
} from './alumni-registration.helper';

export async function registerScopedAlumniForEvent(
  prisma: PrismaService,
  alumniId: string,
  eventId: string,
  tenantId: string,
  rawScope: ActorOrganizationScope | undefined,
) {
  const scope = requireAlumniScope(rawScope);
  const alumniOrganization = await assertAlumniInScope(
    prisma,
    tenantId,
    alumniId,
    scope,
  );
  const eventOrganization = await eventOrganizationId(
    prisma,
    tenantId,
    eventId,
    scope,
  );
  if (!scope.tenantWide && eventOrganization !== alumniOrganization) {
    throw new ForbiddenException(
      'A school-scoped role cannot register another school for this event',
    );
  }
  const alumni = await prisma.alumni.findFirst({
    where: {
      id: alumniId,
      tenant_id: tenantId,
      ...alumniStudentScopeWhere(scope),
    },
  });
  if (!alumni) throw new NotFoundException('Alumni not found');
  const event = await prisma.alumni_events.findFirst({
    where: { id: eventId, tenant_id: tenantId },
  });
  if (!event) throw new NotFoundException('Event not found');
  return prisma.$transaction(
    (tx) =>
      registerForEventTx(tx, {
        alumniId,
        eventId,
        tenantId,
        maxAttendees: event.max_attendees ?? null,
      }),
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

async function updateScopedRegistrationStatus(
  prisma: PrismaService,
  registrationId: string,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  attendanceStatus: 'cancelled',
) {
  const registration = await prisma.alumni_event_registrations.findFirst({
    where: {
      id: registrationId,
      alumni: { tenant_id: tenantId, ...alumniStudentScopeWhere(scope) },
      alumni_events: {
        tenant_id: tenantId,
        ...eventOrganizerScopeWhere(scope),
      },
    },
    select: { id: true },
  });
  if (!registration) throw new NotFoundException('Registration not found');
  // alumni_event_registrations.tenant_id is nullable and was never backfilled,
  // so the write repeats the parent event's tenant the read above proved, not
  // the row's own column: a legacy NULL-tenant row stays cancellable by its
  // owning tenant and is never reachable from another.
  return prisma.alumni_event_registrations.update({
    where: { id: registrationId, alumni_events: { tenant_id: tenantId } },
    data: { attendance_status: attendanceStatus },
    select: ALUMNI_EVENT_REGISTRATION_LIVE_SELECT,
  });
}

export function cancelScopedEventRegistration(
  prisma: PrismaService,
  registrationId: string,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
) {
  return updateScopedRegistrationStatus(
    prisma,
    registrationId,
    tenantId,
    scope,
    'cancelled',
  );
}
