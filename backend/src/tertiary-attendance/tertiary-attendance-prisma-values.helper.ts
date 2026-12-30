import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { canonicalJson } from '../attendance/attendance-intent.helper';
import type { CourseSessionVersion } from './tertiary-attendance-session-version.helper';
import type { TertiaryAttendanceDraftSession } from './tertiary-attendance-store.port';

export function conflict(): never {
  throw new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
    'Version conflict: reload and re-apply',
  );
}

export function notFound(): never {
  throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
}

export function json(value: unknown): Prisma.InputJsonValue {
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (Array.isArray(value)) {
    return value.map((item: unknown) => (item === null ? null : json(item)));
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, Prisma.InputJsonValue | null> = {};
    for (const [name, item] of Object.entries(value)) {
      result[name] = item === null ? null : json(item);
    }
    return result;
  }
  return conflict();
}

export function same(left: unknown, right: unknown): boolean {
  return canonicalJson(left) === canonicalJson(right);
}

function object(value: Prisma.JsonValue): Prisma.JsonObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) conflict();
  return value;
}

function text(value: Prisma.JsonValue | undefined): string {
  if (typeof value !== 'string') conflict();
  return value;
}

function integer(value: Prisma.JsonValue | undefined): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) conflict();
  return value;
}

export function sessionVersion(value: Prisma.JsonValue): CourseSessionVersion {
  const row = object(value);
  return {
    offeringId: text(row.offeringId),
    periodId: text(row.periodId),
    startsAtIso: text(row.startsAtIso),
    endsAtIso: text(row.endsAtIso),
    timezone: text(row.timezone),
    calendarVersion: text(row.calendarVersion),
    roomId: row.roomId === null ? null : text(row.roomId),
    staffId: text(row.staffId),
    timetableVersion: integer(row.timetableVersion),
  };
}

export function draftSessions(
  value: Prisma.JsonValue,
): TertiaryAttendanceDraftSession[] {
  if (!Array.isArray(value)) conflict();
  return value.map((item) => {
    const row = object(item);
    if (!row.version) conflict();
    return {
      sessionKind: text(row.sessionKind),
      staffAssignmentId: text(row.staffAssignmentId),
      version: sessionVersion(row.version),
    };
  });
}
