import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  TIMETABLE_VERSION_LIST_DEFAULT_LIMIT,
  TIMETABLE_VERSION_LIST_MAX_LIMIT,
  type TimetableVersionExceptionListItemDto,
  type TimetableVersionExceptionStatus,
  type TimetableVersionListItemDto,
  type TimetableVersionListPageMetaDto,
  type TimetableVersionListState,
} from './dto/timetable-version-list.dto';
import type { TimetablePolicyRow } from './timetable-version-policy.helper';
import { timetableVersionSchool } from './timetable-version-scope.helper';
import { recordTimetableSignal } from './timetable-version-signals.helper';

/** Which list read refused: an aggregate label, never an identifier. */
export type TimetableVersionListOperation = 'versions' | 'exceptions';

/** Version header columns only: the list never selects slot contents. */
export const TIMETABLE_VERSION_LIST_SELECT = {
  id: true,
  name: true,
  period_id: true,
  version_no: true,
  state: true,
  published_at: true,
  withdrawn_at: true,
  supersedes: true,
  base_version: true,
  created_at: true,
} as const;

export type TimetableVersionListRow = Prisma.timetable_versionsGetPayload<{
  select: typeof TIMETABLE_VERSION_LIST_SELECT;
}>;

export const TIMETABLE_EXCEPTION_LIST_SELECT = {
  id: true,
  version_id: true,
  slot_no_a: true,
  slot_no_b: true,
  resource_id: true,
  reviewer_id: true,
  reason: true,
  offering_versions: true,
  policy_version_id: true,
  accommodation_version: true,
  expires_at: true,
  created_at: true,
} as const;

export type TimetableExceptionListRow =
  Prisma.timetable_clash_exceptionsGetPayload<{
    select: typeof TIMETABLE_EXCEPTION_LIST_SELECT;
  }>;

/** The requested page size, defaulted to 25 and capped at 100 even if validation is bypassed. */
export function timetableListLimit(limit: number | undefined): number {
  const wanted = limit ?? TIMETABLE_VERSION_LIST_DEFAULT_LIMIT;
  return Math.min(Math.max(1, wanted), TIMETABLE_VERSION_LIST_MAX_LIMIT);
}

/** Split a `take: limit + 1` result into the page and its keyset meta. */
export function timetableListPage<T extends { id: string }>(
  rows: T[],
  limit: number,
): { data: T[]; meta: TimetableVersionListPageMetaDto } {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  return {
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    },
  };
}

/** Count one list denial (timetable_view_denied_total) with aggregate labels only. */
export function recordTimetableListDenied(
  reason: 'school_context' | 'not_found',
  operation: TimetableVersionListOperation,
): void {
  recordTimetableSignal('timetable_view_denied_total', { reason, operation });
}

/**
 * A missing, foreign or other-school id: one generic not-found, so the answer never
 * reveals whether the id exists elsewhere. The denial is counted before returning.
 */
export function timetableListNotFound(
  operation: TimetableVersionListOperation,
): DomainException {
  recordTimetableListDenied('not_found', operation);
  return new DomainException(
    ErrorCode.TIMETABLE_VERSION_NOT_FOUND,
    'Timetable version not found',
  );
}

/** The leaf school of the request (ADR-006); a refused school context is counted. */
export async function timetableListSchool(
  prisma: PrismaService,
  actorId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  operation: TimetableVersionListOperation,
): Promise<string> {
  try {
    return await timetableVersionSchool(prisma, actorId, tenantId, scope);
  } catch (error) {
    if (error instanceof ForbiddenException) {
      recordTimetableListDenied('school_context', operation);
    }
    throw error;
  }
}

/**
 * Keyset predicate for the newest-first version list: rows strictly after the cursor
 * row in (created_at DESC, id DESC) order.
 */
export function versionsAfterCursor(cursor: {
  id: string;
  created_at: Date;
}): Prisma.timetable_versionsWhereInput {
  return {
    OR: [
      { created_at: { lt: cursor.created_at } },
      { created_at: cursor.created_at, id: { lt: cursor.id } },
    ],
  };
}

const iso = (value: Date | null): string | null =>
  value ? value.toISOString() : null;

export function toTimetableVersionListItem(
  row: TimetableVersionListRow,
): TimetableVersionListItemDto {
  return {
    id: row.id,
    name: row.name,
    period_id: row.period_id,
    version_no: row.version_no ?? null,
    state: row.state as TimetableVersionListState,
    published_at: iso(row.published_at ?? null),
    withdrawn_at: iso(row.withdrawn_at ?? null),
    supersedes: row.supersedes ?? null,
    base_version: row.base_version,
    created_at: row.created_at.toISOString(),
  };
}

/**
 * Read-time status against the school's current policy. Stale mirrors the publish
 * function (policy version changed) and the exception service (accommodation version
 * changed); with no policy configured nothing can be published, so it is stale too.
 */
export function timetableExceptionStatus(
  row: Pick<
    TimetableExceptionListRow,
    'policy_version_id' | 'accommodation_version' | 'expires_at'
  >,
  policy: Pick<TimetablePolicyRow, 'id' | 'accommodation_version'> | null,
  now: Date,
): TimetableVersionExceptionStatus {
  if (
    !policy ||
    row.policy_version_id !== policy.id ||
    row.accommodation_version !== policy.accommodation_version
  ) {
    return 'stale';
  }
  return row.expires_at.getTime() <= now.getTime() ? 'expired' : 'active';
}

/** The stored offering-version binding, kept to its uuid strings only. */
function offeringVersions(value: Prisma.JsonValue): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string')
    : [];
}

export function toTimetableExceptionListItem(
  row: TimetableExceptionListRow,
  policy: Pick<TimetablePolicyRow, 'id' | 'accommodation_version'> | null,
  now: Date,
): TimetableVersionExceptionListItemDto {
  return {
    id: row.id,
    version_id: row.version_id,
    slot_no_a: row.slot_no_a,
    slot_no_b: row.slot_no_b,
    cohort_id: row.resource_id,
    reviewer_id: row.reviewer_id,
    reason: row.reason,
    offering_versions: offeringVersions(row.offering_versions),
    policy_version_id: row.policy_version_id,
    accommodation_version: row.accommodation_version,
    expires_at: row.expires_at.toISOString(),
    created_at: row.created_at.toISOString(),
    status: timetableExceptionStatus(row, policy, now),
  };
}
