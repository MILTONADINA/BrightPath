import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export interface ScheduleInput {
  intent_id: string;
  starts_at: string;
  ends_at: string;
  location?: string;
}

export interface ChangeScheduleInput extends ScheduleInput {
  base_version: number;
}

/** Event window parsing and replay comparison for activity_event_versions (FR-003, FR-009). */
export function parseEventWindow(
  input: Pick<ScheduleInput, 'starts_at' | 'ends_at' | 'location'>,
): {
  starts: Date;
  ends: Date;
  location: string | null;
} {
  const starts = new Date(input.starts_at);
  const ends = new Date(input.ends_at);
  if (
    Number.isNaN(starts.getTime()) ||
    Number.isNaN(ends.getTime()) ||
    ends <= starts
  ) {
    throw new BadRequestException('Event end must be after its start');
  }
  return { starts, ends, location: input.location ?? null };
}

/** Same intent, same payload: return the original version. Different payload: conflict. */
export function replayEventVersion(
  row: {
    event_id: string;
    version: number;
    starts_at: Date;
    ends_at: Date;
    location: string | null;
    created_by: string;
  },
  window: { starts: Date; ends: Date; location: string | null },
  actorUserId: string,
  eventId: string | null = null,
) {
  const same =
    row.created_by === actorUserId &&
    (eventId === null || row.event_id === eventId) &&
    row.starts_at.getTime() === window.starts.getTime() &&
    row.ends_at.getTime() === window.ends.getTime() &&
    row.location === window.location;
  if (!same) {
    throw new DomainException(
      ErrorCode.ACTIVITY_INTENT_CONFLICT,
      'This intent was already used for a different request',
    );
  }
  return {
    event_id: row.event_id,
    version: row.version,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
  };
}
