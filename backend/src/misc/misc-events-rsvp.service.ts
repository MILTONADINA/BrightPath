import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RsvpEventDto } from './dto/misc-events.dto';
import {
  type EventAttendeeWriteRow,
  upsertAuthorizedEventRsvp,
} from './misc-event-subresource-authz.helper';

/** Portal EventAttendee shape (events.ts) the RSVP response is mapped to. */
export interface EventAttendeeView {
  id: string;
  event_id: string;
  user_id: string | null;
  rsvp_status: string | null;
  attended: boolean;
  rsvp_at: string | null;
  created_at: string;
}

/**
 * Self-service RSVP: upserts the calling user's own event_attendees row for a
 * calendar event. Tenant + user_id are always taken from the JWT, never the
 * request body. The portal has no attendee_type for a self-RSVP, so new rows
 * default to 'user'.
 */
@Injectable()
export class MiscEventsRsvpService {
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

  private toView(row: EventAttendeeWriteRow): EventAttendeeView {
    return {
      id: row.id,
      event_id: row.event_id,
      user_id: row.user_id,
      rsvp_status: row.response_status,
      attended: row.attended,
      rsvp_at: row.responded_at ? row.responded_at.toISOString() : null,
      created_at: row.created_at.toISOString(),
    };
  }

  async rsvp(
    userId: string,
    eventId: string,
    dto: RsvpEventDto,
  ): Promise<EventAttendeeView> {
    const tenantId = await this.resolveTenant(userId);
    const row = await upsertAuthorizedEventRsvp(
      this.prisma,
      tenantId,
      userId,
      eventId,
      dto.status,
    );
    return this.toView(row);
  }
}
