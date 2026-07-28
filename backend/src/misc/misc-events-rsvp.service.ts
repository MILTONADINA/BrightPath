import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RsvpEventDto } from './dto/misc-events.dto';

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

interface AttendeeRow {
  id: string;
  event_id: string;
  user_id: string | null;
  response_status: string | null;
  attended: boolean;
  responded_at: Date | null;
  created_at: Date;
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

  private toView(row: AttendeeRow): EventAttendeeView {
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
    const event = await this.prisma.calendar_events.findFirst({
      where: { id: eventId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!event) {
      throw new NotFoundException('Calendar event not found');
    }
    const now = new Date();
    const existing = await this.prisma.event_attendees.findFirst({
      where: {
        event_id: eventId,
        tenant_id: tenantId,
        user_id: userId,
        deleted_at: null,
      },
      select: { id: true },
    });
    const row = existing
      ? await this.updateResponse(existing.id, dto.status, now)
      : await this.createOrRecoverRsvp(
          tenantId,
          eventId,
          userId,
          dto.status,
          now,
        );
    return this.toView(row);
  }

  private updateResponse(
    id: string,
    status: string,
    now: Date,
  ): Promise<AttendeeRow> {
    return this.prisma.event_attendees.update({
      where: { id },
      data: { response_status: status, responded_at: now, updated_at: now },
    });
  }

  /**
   * Insert the self-RSVP row. Two concurrent RSVPs can both observe no existing
   * row and both attempt an INSERT (TOCTOU race). The partial unique index on
   * (tenant_id, event_id, user_id) WHERE deleted_at IS NULL (migration
   * 20260719020000) makes the loser raise P2002; we collapse that duplicate by
   * re-reading and updating the row the winner created, so the caller still gets
   * their chosen status back instead of a 500.
   */
  private async createOrRecoverRsvp(
    tenantId: string,
    eventId: string,
    userId: string,
    status: string,
    now: Date,
  ): Promise<AttendeeRow> {
    try {
      return await this.prisma.event_attendees.create({
        data: {
          tenant_id: tenantId,
          event_id: eventId,
          user_id: userId,
          attendee_type: 'user',
          response_status: status,
          responded_at: now,
        },
      });
    } catch (err: unknown) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        const winner = await this.prisma.event_attendees.findFirst({
          where: {
            event_id: eventId,
            tenant_id: tenantId,
            user_id: userId,
            deleted_at: null,
          },
          select: { id: true },
        });
        if (winner) {
          return this.updateResponse(winner.id, status, now);
        }
      }
      throw err;
    }
  }
}
