import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddEventAttendeesDto,
  CreateEventReminderDto,
  UpdateEventAttendeeDto,
} from './dto/misc-events.dto';
import {
  addAuthorizedEventAttendees,
  createAuthorizedEventReminder,
  deleteAuthorizedEventReminder,
  listAuthorizedEventAttendees,
  updateAuthorizedEventAttendee,
} from './misc-event-subresource-authz.helper';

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

  async listAttendees(
    userId: string,
    eventId: string,
    query: { page?: number; limit?: number } = {},
  ) {
    const tenantId = await this.resolveTenant(userId);
    return listAuthorizedEventAttendees(
      this.prisma,
      tenantId,
      userId,
      eventId,
      query,
    );
  }

  async addAttendees(
    userId: string,
    eventId: string,
    dto: AddEventAttendeesDto,
  ) {
    const tenantId = await this.resolveTenant(userId);
    return addAuthorizedEventAttendees(
      this.prisma,
      tenantId,
      userId,
      eventId,
      dto,
    );
  }

  async updateAttendee(
    userId: string,
    attendeeId: string,
    dto: UpdateEventAttendeeDto,
  ) {
    const tenantId = await this.resolveTenant(userId);
    return updateAuthorizedEventAttendee(
      this.prisma,
      tenantId,
      userId,
      attendeeId,
      dto,
    );
  }

  async createReminder(
    userId: string,
    eventId: string,
    dto: CreateEventReminderDto,
  ) {
    const tenantId = await this.resolveTenant(userId);
    return createAuthorizedEventReminder(
      this.prisma,
      tenantId,
      userId,
      eventId,
      dto,
    );
  }

  async deleteReminder(userId: string, reminderId: string) {
    const tenantId = await this.resolveTenant(userId);
    return deleteAuthorizedEventReminder(
      this.prisma,
      tenantId,
      userId,
      reminderId,
    );
  }
}
