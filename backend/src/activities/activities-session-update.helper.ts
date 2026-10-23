import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  SessionUpdateInput,
  toSessionDate,
} from './activities-sessions.helpers';
import { mergedSessionTiming } from './activities-session-write.helper';

/**
 * Allowlisted column map for a session PATCH: only the wire fields that were
 * sent, translated to real columns (never the DTO spread raw into Prisma).
 * PATCH never cancels or un-cancels: the cancel route is first-cancel-wins and
 * records the reason, so a status change on a cancelled session is a 409.
 */
export function buildSessionUpdate(
  session: {
    status: string | null;
    session_time: Date | null;
    duration_minutes: number | null;
  },
  input: SessionUpdateInput,
): Prisma.activity_sessionsUncheckedUpdateInput {
  const data: Prisma.activity_sessionsUncheckedUpdateInput = {
    updated_at: new Date(),
  };
  if (input.session_date !== undefined)
    data.session_date = toSessionDate(input.session_date);
  Object.assign(data, mergedSessionTiming(session, input));
  if (input.location !== undefined) data.location = input.location ?? null;
  if (input.notes !== undefined) data.description = input.notes ?? null;
  if (input.status !== undefined) {
    if (session.status === 'cancelled') {
      throw new ConflictException('A cancelled session cannot change status');
    }
    data.status = input.status;
  }
  return data;
}
