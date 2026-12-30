import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Feature 72 FR-003 / US-72.3 - keyset cursor and not-found error for the
 * participation-evidence read. The capability is group A's
 * LMS_VIDEO_PROVIDER_OPERATIONS.PARTICIPATION_READ, admitted by
 * LmsVideoCapabilityGuard (deny-by-default, OWNER-GRANT-001).
 */

/** Upper bound on provider sessions per lesson (one room per lesson version). */
export const LMS_VIDEO_SESSIONS_PER_LESSON_LIMIT = 100;

/** Unknown lesson or a lesson in another tenant/school: one 404, no existence leak. */
export function lessonNotFound(): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Lesson not found');
}

export interface ParticipationCursor {
  readonly occurredAt: Date;
  readonly id: string;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * occurred_at is timestamptz(6) but every value is written from a JavaScript
 * Date parsed from the signed callback, so it carries millisecond precision
 * and the ISO cursor reproduces the stored boundary exactly.
 */
export function encodeParticipationCursor(row: {
  occurred_at: Date;
  id: string;
}): string {
  return Buffer.from(
    JSON.stringify({ v: 1, o: row.occurred_at.toISOString(), i: row.id }),
  ).toString('base64url');
}

export function decodeParticipationCursor(
  after: string | undefined,
): ParticipationCursor | null {
  if (!after) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(after, 'base64url').toString('utf8'),
    ) as {
      v?: unknown;
      o?: unknown;
      i?: unknown;
    };
    const occurredAt = new Date(String(parsed.o));
    if (
      parsed.v !== 1 ||
      typeof parsed.i !== 'string' ||
      !UUID_RE.test(parsed.i) ||
      typeof parsed.o !== 'string' ||
      Number.isNaN(occurredAt.getTime())
    ) {
      throw new Error('bad cursor');
    }
    return { occurredAt, id: parsed.i };
  } catch {
    throw new BadRequestException('Invalid pagination cursor');
  }
}

/** Strictly-after keyset predicate for ORDER BY occurred_at ASC, id ASC. */
export function afterCursorWhere(cursor: ParticipationCursor | null) {
  if (!cursor) return {};
  return {
    OR: [
      { occurred_at: { gt: cursor.occurredAt } },
      { occurred_at: cursor.occurredAt, id: { gt: cursor.id } },
    ],
  };
}
