import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { canonicalJson } from '../attendance/attendance-intent.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Shared scope, intent and refusal helpers for the academic structure versions of
 * features/feature-31-record-boundaries.md (US-31.1, FR-001..FR-005).
 */

export const ACADEMIC_VERSIONS_FEATURE = 'Academic structure versions';
/** Adds intent columns and the cohort capacity guard these services depend on. */
export const ACADEMIC_VERSION_INTENTS_MIGRATION =
  '20261110124411_31_academic_version_intents.sql';

/**
 * Publishing or superseding a calendar, cohort or staff assignment is a school
 * leadership act. The set mirrors ACADEMIC_POLICY_ROLES of feature 02; no role
 * rank grants it (INV-AUTHZ-001).
 */
export const ACADEMIC_VERSION_PUBLISH_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
];

/** Reading versions: publishers plus the academic staff who act on them. */
export const ACADEMIC_VERSION_READ_ROLES: AppRole[] = [
  ...ACADEMIC_VERSION_PUBLISH_ROLES,
  APP_ROLES.TEACHER,
  APP_ROLES.HOD,
  APP_ROLES.HOD_TVET,
  APP_ROLES.DEPUTY_ACADEMICS,
  APP_ROLES.DIRECTOR_OF_STUDIES,
];

/** Lists never return more than this many rows per page. */
export const ACADEMIC_VERSION_PAGE_MAX = 100;

/** A @db.Date column value from a validated YYYY-MM-DD calendar day. */
export function toDbDate(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

/** The calendar day a @db.Date column holds. */
export function fromDbDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/** Effect-defining digest of a request: every field except the intent id itself. */
export function academicIntentDigest(dto: object): string {
  const { intent_id: _ignored, ...effect } = dto as Record<string, unknown>;
  return createHash('sha256').update(canonicalJson(effect)).digest('hex');
}

/** A replayed intent must carry the same effect; otherwise the key was reused. */
export function assertSameIntentDigest(
  stored: string | null,
  digest: string,
): void {
  if (stored !== digest) {
    throw new DomainException(
      ErrorCode.ACADEMIC_VERSION_INTENT_REUSED,
      'This intent was already used for a different academic change. Start a new change.',
    );
  }
}

export function academicVersionNotFound(kind: string): DomainException {
  return new DomainException(
    ErrorCode.ACADEMIC_VERSION_NOT_FOUND,
    `${kind} not found at this school`,
  );
}

export function academicVersionStale(kind: string): DomainException {
  return new DomainException(
    ErrorCode.ACADEMIC_VERSION_STALE,
    `${kind} changed since you opened it. Reload and try again.`,
  );
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

const DB_REFUSALS: ReadonlyArray<[string, ErrorCode, string]> = [
  [
    'academic.term_overlap',
    ErrorCode.ACADEMIC_CALENDAR_DRAFT_INVALID,
    'Two terms overlap.',
  ],
  [
    'academic.calendar_no_terms',
    ErrorCode.ACADEMIC_CALENDAR_DRAFT_INVALID,
    'A calendar needs at least one term before it can be published.',
  ],
  [
    'academic.calendar_not_draft',
    ErrorCode.ACADEMIC_CALENDAR_NOT_DRAFT,
    'Only a draft calendar can be published.',
  ],
  [
    'academic.calendar_published_immutable',
    ErrorCode.ACADEMIC_VERSION_IMMUTABLE,
    'A published calendar cannot be edited; draft a new version.',
  ],
  [
    'academic.cohort_period_not_published',
    ErrorCode.ACADEMIC_PERIOD_NOT_PUBLISHED,
    'The academic period of this cohort is not published.',
  ],
  [
    'academic.cohort_capacity_full',
    ErrorCode.ACADEMIC_COHORT_CAPACITY_FULL,
    'This cohort has no remaining seat.',
  ],
  [
    'academic.assignment_overlap',
    ErrorCode.ACADEMIC_ASSIGNMENT_OVERLAP,
    'This staff member already holds an overlapping assignment for this subject and cohort.',
  ],
  [
    'academic.version_immutable',
    ErrorCode.ACADEMIC_VERSION_IMMUTABLE,
    'A published version is never edited in place.',
  ],
];

/**
 * Map a refusal raised by the version tables' guard functions to its typed code.
 * Returns null for anything else so the caller rethrows it unchanged.
 */
export function academicDbRefusal(error: unknown): DomainException | null {
  const message = error instanceof Error ? error.message : '';
  for (const [needle, code, text] of DB_REFUSALS) {
    if (message.includes(needle)) return new DomainException(code, text);
  }
  return null;
}

/** Rethrow a guard refusal as its typed code, a unique race as stale, else unchanged. */
export function rethrowAcademicWriteError(error: unknown, kind: string): never {
  const refusal = academicDbRefusal(error);
  if (refusal) throw refusal;
  if (isUniqueViolation(error)) throw academicVersionStale(kind);
  throw error;
}
