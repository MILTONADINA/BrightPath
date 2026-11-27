import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** Stable `timetable.*` tokens raised by the database functions. */
const TOKEN_CODES: ReadonlyArray<readonly [string, ErrorCode, string]> = [
  [
    'timetable.version_not_found',
    ErrorCode.TIMETABLE_VERSION_NOT_FOUND,
    'Timetable version not found',
  ],
  [
    'timetable.policy_not_configured',
    ErrorCode.TIMETABLE_POLICY_NOT_CONFIGURED,
    'No timetable policy is configured for this school',
  ],
  [
    'timetable.policy_stale',
    ErrorCode.TIMETABLE_POLICY_STALE,
    'The scheduling policy changed after this draft or exception was prepared',
  ],
  [
    'timetable.stale_base',
    ErrorCode.TIMETABLE_VERSION_CONFLICT,
    'The timetable changed since you loaded it; reload and review',
  ],
  [
    'timetable.not_a_draft',
    ErrorCode.TIMETABLE_NOT_A_DRAFT,
    'Only a draft timetable version can be edited or published',
  ],
  [
    'timetable.not_published',
    ErrorCode.TIMETABLE_NOT_PUBLISHED,
    'This version is not the current published timetable',
  ],
  [
    'timetable.already_withdrawn',
    ErrorCode.TIMETABLE_NOT_PUBLISHED,
    'A withdrawal is already recorded for this version',
  ],
];

/** The shared refusal for an intent reused with a different request. */
export function timetableIntentConflict(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent was already used for a different timetable request',
  });
}

function messageOf(error: unknown): string {
  if (!(error instanceof Error)) return '';
  const meta = (error as { meta?: { message?: unknown } }).meta;
  return `${error.message} ${typeof meta?.message === 'string' ? meta.message : ''}`;
}

/** The `timetable.*` token a database error carries, or null. */
export function timetableDbToken(error: unknown): string | null {
  const match = /timetable\.[a-z_]+/.exec(messageOf(error));
  return match ? match[0] : null;
}

/**
 * FR-005/US-89.3: when the only reason a publish re-validation failed is that
 * another published version already holds a resource (the serialized side of a
 * publish race), the loser gets the same resource conflict the exclusion
 * constraint raises when the race interleaves, naming the draft's own resource.
 */
export function publishedCollisionOnly(
  report?: readonly Record<string, unknown>[],
): { resource_kind: string; resource_id: string | null } | null {
  if (!report?.length) return null;
  if (!report.every((entry) => entry.type === 'published_collision')) {
    return null;
  }
  const first = report[0];
  return {
    resource_kind:
      typeof first.resource_kind === 'string' ? first.resource_kind : 'unknown',
    resource_id:
      typeof first.resource_id === 'string' ? first.resource_id : null,
  };
}

/**
 * Translate a refusal raised by a timetable database function into its registered
 * domain error. Unknown errors are rethrown untouched (never invented as a refusal).
 * `report` is the fresh validation report to expose with a validation failure.
 */
export function mapTimetableDbError(
  error: unknown,
  report?: readonly Record<string, unknown>[],
): never {
  const message = messageOf(error);
  const token = timetableDbToken(error);
  if (token === 'timetable.intent_conflict') throw timetableIntentConflict();
  if (token === 'timetable.resource_conflict') {
    const hit = /kind=([a-z]+) id=([0-9a-f-]+)/.exec(message);
    throw new DomainException(
      ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
      'A room, teacher or class is already reserved for an overlapping time',
      { resource_kind: hit?.[1] ?? 'unknown', resource_id: hit?.[2] ?? null },
    );
  }
  if (token === 'timetable.validation_failed') {
    const held = publishedCollisionOnly(report);
    if (held) {
      throw new DomainException(
        ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
        'A room, teacher or class is already reserved for an overlapping time',
        held,
      );
    }
    throw new DomainException(
      ErrorCode.TIMETABLE_VALIDATION_FAILED,
      'The draft has validation errors; the published timetable is unchanged',
      { errors: report ?? [] },
    );
  }
  if (token === 'timetable.validation_required') {
    throw new DomainException(
      ErrorCode.TIMETABLE_VALIDATION_FAILED,
      'The draft must be validated before it can be published',
      { errors: [{ type: 'validation_required' }] },
    );
  }
  if (token === 'timetable.notice_too_short') {
    throw new DomainException(
      ErrorCode.TIMETABLE_VALIDATION_FAILED,
      'The effective time is earlier than the policy notice allows',
      { errors: [{ type: 'notice_too_short' }] },
    );
  }
  const row = TOKEN_CODES.find(([known]) => known === token);
  if (row) throw new DomainException(row[1], row[2]);
  // The exclusion constraint is the backstop when a raced publisher slips past the pre-check.
  if (/timetable_reservations_no_overlap|23P01/.test(message)) {
    throw new DomainException(
      ErrorCode.TIMETABLE_RESOURCE_CONFLICT,
      'A room, teacher or class is already reserved for an overlapping time',
      { resource_kind: 'unknown', resource_id: null },
    );
  }
  throw error;
}
