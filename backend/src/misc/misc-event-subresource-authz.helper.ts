import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import { APP_ROLES } from '../auth/app-roles';
import {
  type ActorRoleRow,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import {
  audiencesForRoles,
  resolveViewerClassScope,
} from '../communication/announcement-audience.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddEventAttendeesDto,
  CreateEventReminderDto,
  UpdateEventAttendeeDto,
} from './dto/misc-events.dto';
import { listEventAttendeesWithProfiles } from './misc-event-attendee-list.helper';
import { assertAttendeeUsersInTenant } from './misc-event-attendees.guard';

export interface EventParentRow {
  id: string;
  organization_id: string | null;
  created_by: string | null;
  target_audience: string;
  target_class_id: string | null;
  target_grade_id: string | null;
}

interface LockedSubresourceParent extends EventParentRow {
  resource_id: string;
}

export interface EventAttendeeWriteRow {
  id: string;
  event_id: string;
  user_id: string | null;
  response_status: string | null;
  attended: boolean;
  responded_at: Date | null;
  created_at: Date;
}

const EVENT_LEADERSHIP_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
] as const;

const EVENT_SELF_EDITOR_ROLES = [APP_ROLES.TEACHER, APP_ROLES.HOD] as const;

const EVENT_PARENT_SELECT = {
  id: true,
  organization_id: true,
  created_by: true,
  target_audience: true,
  target_class_id: true,
  target_grade_id: true,
} as const;

/**
 * Event subresources inherit the canonical event editor policy, with the
 * capability's organization kept on the same role row. Leadership may manage
 * an event in its own school; teachers/HODs may manage only an event they
 * created in a school covered by their own teaching/HOD row.
 */
export function assertCanManageEventParent(
  event: EventParentRow,
  actorUserId: string,
  roleRows: readonly ActorRoleRow[],
): void {
  const leadershipRows = roleRowsAuthorizingCapabilities(
    roleRows,
    EVENT_LEADERSHIP_ROLES,
  );
  if (
    leadershipRows.length > 0 &&
    scopeCoversOrganization(
      scopeFromRoleRows(leadershipRows),
      event.organization_id,
    )
  ) {
    return;
  }

  const selfEditorRows = roleRowsAuthorizingCapabilities(
    roleRows,
    EVENT_SELF_EDITOR_ROLES,
  );
  if (
    event.created_by === actorUserId &&
    selfEditorRows.length > 0 &&
    scopeCoversOrganization(
      scopeFromRoleRows(selfEditorRows),
      event.organization_id,
    )
  ) {
    return;
  }

  throw new ForbiddenException('You cannot manage this calendar event');
}

async function loadEventParent(
  prisma: PrismaService,
  tenantId: string,
  eventId: string,
): Promise<EventParentRow> {
  const event = await prisma.calendar_events.findFirst({
    where: { id: eventId, tenant_id: tenantId },
    select: EVENT_PARENT_SELECT,
  });
  if (!event) throw new NotFoundException('Calendar event not found');
  return event;
}

const EVENT_ROW_LOCKS = ['UPDATE', 'SHARE'] as const;
type EventRowLock = (typeof EVENT_ROW_LOCKS)[number];

async function lockEventParent(
  tx: Prisma.TransactionClient,
  tenantId: string,
  eventId: string,
  lock: EventRowLock = 'UPDATE',
): Promise<EventParentRow> {
  const rows = await tx.$queryRaw<EventParentRow[]>(Prisma.sql`
    SELECT id,
           organization_id,
           created_by,
           target_audience,
           target_class_id,
           target_grade_id
    FROM calendar_events
    WHERE id = ${eventId}::uuid
      AND tenant_id = ${tenantId}::uuid
    FOR ${Prisma.raw(
      assertSafeIdentifier(lock, 'row lock mode', {
        allowed: EVENT_ROW_LOCKS,
      }),
    )}
  `);
  if (!rows[0]) throw new NotFoundException('Calendar event not found');
  return rows[0];
}

async function lockAttendeeParent(
  tx: Prisma.TransactionClient,
  tenantId: string,
  attendeeId: string,
): Promise<LockedSubresourceParent> {
  const rows = await tx.$queryRaw<LockedSubresourceParent[]>(Prisma.sql`
    SELECT attendee.id AS resource_id,
           event_parent.id,
           event_parent.organization_id,
           event_parent.created_by,
           event_parent.target_audience,
           event_parent.target_class_id,
           event_parent.target_grade_id
    FROM event_attendees attendee
    JOIN calendar_events event_parent
      ON event_parent.id = attendee.event_id
     AND event_parent.tenant_id = ${tenantId}::uuid
    WHERE attendee.id = ${attendeeId}::uuid
      AND attendee.tenant_id = ${tenantId}::uuid
      AND attendee.deleted_at IS NULL
    FOR UPDATE OF attendee, event_parent
  `);
  if (!rows[0]) throw new NotFoundException('Event attendee not found');
  return rows[0];
}

async function lockReminderParent(
  tx: Prisma.TransactionClient,
  tenantId: string,
  reminderId: string,
): Promise<LockedSubresourceParent> {
  const rows = await tx.$queryRaw<LockedSubresourceParent[]>(Prisma.sql`
    SELECT reminder.id AS resource_id,
           event_parent.id,
           event_parent.organization_id,
           event_parent.created_by,
           event_parent.target_audience,
           event_parent.target_class_id,
           event_parent.target_grade_id
    FROM event_reminders reminder
    JOIN calendar_events event_parent
      ON event_parent.id = reminder.event_id
     AND event_parent.tenant_id = ${tenantId}::uuid
    WHERE reminder.id = ${reminderId}::uuid
      AND reminder.tenant_id = ${tenantId}::uuid
      AND reminder.deleted_at IS NULL
    FOR UPDATE OF reminder, event_parent
  `);
  if (!rows[0]) throw new NotFoundException('Event reminder not found');
  return rows[0];
}

async function assertManager(
  prisma: Pick<PrismaService, 'user_roles'>,
  event: EventParentRow,
  tenantId: string,
  actorUserId: string,
): Promise<void> {
  assertCanManageEventParent(
    event,
    actorUserId,
    await resolveActorRoleRows(prisma, tenantId, actorUserId),
  );
}

export async function listAuthorizedEventAttendees(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  eventId: string,
  query: { page?: number; limit?: number } = {},
) {
  const event = await loadEventParent(prisma, tenantId, eventId);
  await assertManager(prisma, event, tenantId, actorUserId);
  return listEventAttendeesWithProfiles(prisma, tenantId, event.id, query);
}

export async function addAuthorizedEventAttendees(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  eventId: string,
  dto: AddEventAttendeesDto,
) {
  return prisma.$transaction(async (tx) => {
    const event = await lockEventParent(tx, tenantId, eventId);
    await assertManager(tx, event, tenantId, actorUserId);
    await assertAttendeeUsersInTenant(
      tx as unknown as PrismaService,
      tenantId,
      dto.attendees.map((attendee) => attendee.user_id),
    );

    const userIds = dto.attendees
      .map((attendee) => attendee.user_id)
      .filter((userId): userId is string => !!userId);
    const present = userIds.length
      ? await tx.event_attendees.findMany({
          // prisma-scan-allow-unbounded: bounded by the DTO's <=100 user ids.
          where: {
            tenant_id: tenantId,
            event_id: event.id,
            user_id: { in: userIds },
            deleted_at: null,
          },
          select: { user_id: true },
        })
      : [];
    const presentIds = new Set(present.map(({ user_id }) => user_id));
    const toCreate = dto.attendees.filter(
      ({ user_id }) => !user_id || !presentIds.has(user_id),
    );
    return Promise.all(
      toCreate.map((attendee) =>
        tx.event_attendees.create({
          data: {
            tenant_id: tenantId,
            event_id: event.id,
            user_id: attendee.user_id ?? null,
            attendee_type: attendee.attendee_type,
            response_status: attendee.response_status ?? null,
            attended: attendee.attended ?? false,
          },
        }),
      ),
    );
  });
}

export async function updateAuthorizedEventAttendee(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  attendeeId: string,
  dto: UpdateEventAttendeeDto,
) {
  return prisma.$transaction(async (tx) => {
    const parent = await lockAttendeeParent(tx, tenantId, attendeeId);
    await assertManager(tx, parent, tenantId, actorUserId);
    const now = new Date();
    const updated = await tx.event_attendees.updateMany({
      where: {
        id: parent.resource_id,
        tenant_id: tenantId,
        event_id: parent.id,
        deleted_at: null,
      },
      data: {
        ...(dto.attended !== undefined ? { attended: dto.attended } : {}),
        ...(dto.response_status !== undefined
          ? { response_status: dto.response_status }
          : {}),
        responded_at: now,
        updated_at: now,
      },
    });
    if (updated.count !== 1) {
      throw new NotFoundException('Event attendee not found');
    }
    const row = await tx.event_attendees.findFirst({
      where: {
        id: parent.resource_id,
        tenant_id: tenantId,
        event_id: parent.id,
        deleted_at: null,
      },
    });
    if (!row) throw new NotFoundException('Event attendee not found');
    return row;
  });
}

export async function createAuthorizedEventReminder(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  eventId: string,
  dto: CreateEventReminderDto,
) {
  return prisma.$transaction(async (tx) => {
    const event = await lockEventParent(tx, tenantId, eventId);
    await assertManager(tx, event, tenantId, actorUserId);
    return tx.event_reminders.create({
      data: {
        tenant_id: tenantId,
        event_id: event.id,
        remind_at: new Date(dto.remindAt),
        channel: dto.channel,
      },
    });
  });
}

export async function deleteAuthorizedEventReminder(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  reminderId: string,
): Promise<{ success: true }> {
  return prisma.$transaction(async (tx) => {
    const parent = await lockReminderParent(tx, tenantId, reminderId);
    await assertManager(tx, parent, tenantId, actorUserId);
    const deleted = await tx.event_reminders.updateMany({
      where: {
        id: parent.resource_id,
        tenant_id: tenantId,
        event_id: parent.id,
        deleted_at: null,
      },
      data: { deleted_at: new Date(), updated_at: new Date() },
    });
    if (deleted.count !== 1) {
      throw new NotFoundException('Event reminder not found');
    }
    return { success: true };
  });
}

async function isRsvpAudienceMember(
  tx: Prisma.TransactionClient,
  event: EventParentRow,
  tenantId: string,
  actorUserId: string,
  invited: boolean,
): Promise<boolean> {
  if (invited) return true;
  const roleRows = await resolveActorRoleRows(tx, tenantId, actorUserId);
  const effectiveRoles = rolesEffectiveInOrganization(
    roleRows,
    event.organization_id,
  );
  if (effectiveRoles.length === 0) return false;

  const audience = event.target_audience.trim().toLowerCase();
  if (audience === 'all') return true;
  const audiences = audiencesForRoles(effectiveRoles);
  if (['staff', 'teachers', 'students', 'parents'].includes(audience)) {
    return audiences.includes(audience);
  }
  if (
    audience !== 'class' &&
    audience !== 'specific_class' &&
    audience !== 'specific_grade'
  ) {
    return false;
  }

  const scope = await resolveViewerClassScope(
    tx as unknown as PrismaService,
    actorUserId,
    tenantId,
  );
  if (audience === 'specific_grade') {
    return (
      !!event.target_grade_id && scope.gradeIds.includes(event.target_grade_id)
    );
  }
  return (
    !!event.target_class_id && scope.classIds.includes(event.target_class_id)
  );
}

export async function upsertAuthorizedEventRsvp(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  eventId: string,
  status: string,
): Promise<EventAttendeeWriteRow> {
  return prisma.$transaction(async (tx) => {
    // SHARE keeps the parent stable without serializing unrelated attendees.
    const event = await lockEventParent(tx, tenantId, eventId, 'SHARE');
    const existing = await tx.event_attendees.findFirst({
      where: {
        event_id: event.id,
        tenant_id: tenantId,
        user_id: actorUserId,
        deleted_at: null,
      },
      select: { attendee_type: true },
    });
    // Self-RSVP rows are stamped `user`; only a management-created typed row is
    // independent invitation evidence. This prevents a legacy unauthorized
    // self-RSVP from becoming its own permanent authorization grant.
    const invited = !!existing && existing.attendee_type !== 'user';
    if (
      !(await isRsvpAudienceMember(tx, event, tenantId, actorUserId, invited))
    ) {
      throw new ForbiddenException(
        'You are not invited to this calendar event',
      );
    }

    const now = new Date();
    const rows = await tx.$queryRaw<EventAttendeeWriteRow[]>(Prisma.sql`
      INSERT INTO event_attendees (
        tenant_id,
        event_id,
        user_id,
        attendee_type,
        response_status,
        responded_at,
        updated_at
      )
      VALUES (
        ${tenantId}::uuid,
        ${event.id}::uuid,
        ${actorUserId}::uuid,
        'user',
        ${status},
        ${now},
        ${now}
      )
      ON CONFLICT (tenant_id, event_id, user_id)
        WHERE deleted_at IS NULL
      DO UPDATE SET
        response_status = EXCLUDED.response_status,
        responded_at = EXCLUDED.responded_at,
        updated_at = EXCLUDED.updated_at
      RETURNING id,
                event_id,
                user_id,
                response_status,
                attended,
                responded_at,
                created_at
    `);
    if (!rows[0]) throw new NotFoundException('Event RSVP could not be saved');
    return rows[0];
  });
}
