import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddEventAttendeesDto,
  CreateEventReminderDto,
  UpdateEventAttendeeDto,
} from './dto/misc-events.dto';
import { assertAttendeeUsersInTenant } from './misc-event-attendees.guard';

/**
 * Event attendees (RSVP roster) and event reminders for calendar_events.
 * Tenant is always resolved from the caller's profile, never the request body.
 */
@Injectable()
export class MiscEventsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  private async assertEvent(eventId: string, tenantId: string): Promise<void> {
    const event = await this.prisma.calendar_events.findFirst({
      where: { id: eventId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!event) {
      throw new NotFoundException('Calendar event not found');
    }
  }

  async listAttendees(userId: string, eventId: string) {
    const tenantId = await this.resolveTenant(userId);
    await this.assertEvent(eventId, tenantId);
    return this.prisma.event_attendees.findMany({
      where: { event_id: eventId, tenant_id: tenantId, deleted_at: null },
      orderBy: { created_at: 'asc' },
      take: 100,
    });
  }

  async addAttendees(
    userId: string,
    eventId: string,
    dto: AddEventAttendeesDto,
  ) {
    const tenantId = await this.resolveTenant(userId);
    await this.assertEvent(eventId, tenantId);
    await assertAttendeeUsersInTenant(
      this.prisma,
      tenantId,
      dto.attendees.map((attendee) => attendee.user_id),
    );
    // R77-04 idempotency: re-submitting the same roster would duplicate attendee
    // rows. Skip any (event,user) already present (one batched read, not N).
    const userIds = dto.attendees
      .map((a) => a.user_id)
      .filter((u): u is string => !!u);
    const present = userIds.length
      ? await this.prisma.event_attendees.findMany({
          // prisma-scan-allow-unbounded: bounded by the request's userIds in-list
          // (the dedup existence check for the incoming roster).
          where: {
            tenant_id: tenantId,
            event_id: eventId,
            user_id: { in: userIds },
            // R105: match listAttendees/updateAttendee (both filter deleted_at)
            // so a soft-deleted attendee can still be re-added — parity.
            deleted_at: null,
          },
          select: { user_id: true },
        })
      : [];
    const presentSet = new Set(present.map((e) => e.user_id));
    const toCreate = dto.attendees.filter(
      (a) => !a.user_id || !presentSet.has(a.user_id),
    );
    // Atomicity: fan out the roster inserts inside a single transaction so a
    // mid-batch failure rolls back the whole roster instead of committing a
    // partial one (mirrors attendance-bulk.service.ts).
    const created = await this.prisma.$transaction((tx) =>
      Promise.all(
        toCreate.map((a) =>
          tx.event_attendees.create({
            data: {
              tenant_id: tenantId,
              event_id: eventId,
              user_id: a.user_id ?? null,
              attendee_type: a.attendee_type,
              response_status: a.response_status ?? null,
              attended: a.attended ?? false,
            },
          }),
        ),
      ),
    );
    return created;
  }

  async updateAttendee(
    userId: string,
    attendeeId: string,
    dto: UpdateEventAttendeeDto,
  ) {
    const tenantId = await this.resolveTenant(userId);
    const existing = await this.prisma.event_attendees.findFirst({
      where: { id: attendeeId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Event attendee not found');
    }
    return this.prisma.event_attendees.update({
      where: { id: attendeeId },
      data: {
        ...(dto.attended !== undefined ? { attended: dto.attended } : {}),
        ...(dto.response_status !== undefined
          ? { response_status: dto.response_status }
          : {}),
        responded_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  async createReminder(
    userId: string,
    eventId: string,
    dto: CreateEventReminderDto,
  ) {
    const tenantId = await this.resolveTenant(userId);
    await this.assertEvent(eventId, tenantId);
    return this.prisma.event_reminders.create({
      data: {
        tenant_id: tenantId,
        event_id: eventId,
        remind_at: new Date(dto.remindAt),
        channel: dto.channel,
      },
    });
  }

  async deleteReminder(userId: string, reminderId: string) {
    const tenantId = await this.resolveTenant(userId);
    const existing = await this.prisma.event_reminders.findFirst({
      where: { id: reminderId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Event reminder not found');
    }
    await this.prisma.event_reminders.update({
      where: { id: reminderId },
      data: { deleted_at: new Date() },
    });
    return { success: true };
  }
}
