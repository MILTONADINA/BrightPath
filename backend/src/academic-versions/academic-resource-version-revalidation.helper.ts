import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  FACILITY_NOT_LINKED,
  type AcademicResourceBookingDto,
  type AcademicResourceRevalidationDto,
  type RevalidationReason,
} from './academic-resource-version-facility.dto';
import type { LinkedResourceRow } from './academic-resource-version-facility.helper';
import { academicVersionNotFound } from './academic-version-common.helper';
import type { RecordBoundaryResourcePublishDto } from './dto/record-boundary-resource.dto';

/**
 * The future bookings a superseding edit invalidates (FR-038). Nothing is stored
 * or rewritten: the list is read from the timetable versions, bounded by the
 * recorded instant of the change, so the same change always answers the same list.
 */
export const REVALIDATION_LIMIT = 100;
const READ_SIZE = 500;

interface ReservationRow {
  id: string;
  version_id: string;
  slot_no: number;
  resource_id: string;
  starts_at: Date | string;
  ends_at: Date | string;
  local_start: string;
  local_end: string;
}

type Window = RecordBoundaryResourcePublishDto['availability'][number];

interface Judged {
  facilityId: string;
  linkChanged: boolean;
  capacityReduced: boolean;
  kindChanged: boolean;
  availability: Window[];
  safety: Array<{ expires_on: string | null }>;
}

/** The objects of a stored JSON array column. */
function records(value: Prisma.JsonValue): Prisma.JsonObject[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    item !== null && typeof item === 'object' && !Array.isArray(item)
      ? [item]
      : [],
  );
}

// A malformed stored time never covers a booking, so it cannot pass one.
const text = (value: Prisma.JsonValue | undefined): string =>
  typeof value === 'string' ? value : '';

const windowsOf = (value: Prisma.JsonValue): Window[] =>
  records(value).map((w) => ({
    weekday: Number(w.weekday),
    starts_at: text(w.starts_at),
    ends_at: text(w.ends_at),
  }));

const assertionsOf = (value: Prisma.JsonValue): Judged['safety'] =>
  records(value).map((s) => ({
    expires_on: typeof s.expires_on === 'string' ? s.expires_on : null,
  }));

/** Whether the whole school-local interval lies inside the weekday windows. */
function fits(start: string, end: string, windows: Window[]): boolean {
  const day = start.slice(0, 10);
  if (end.slice(0, 10) !== day) return false;
  const weekday = ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  let reach = start.slice(11);
  for (const w of windows
    .filter((item) => item.weekday === weekday)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    const opens = `${w.starts_at}:00`;
    const closes = `${w.ends_at}:00`;
    if (opens <= reach && closes > reach) reach = closes;
  }
  return reach >= end.slice(11);
}

function reasons(row: ReservationRow, change: Judged): RevalidationReason[] {
  const out: RevalidationReason[] = [];
  if (change.linkChanged) out.push('FACILITY_LINK_CHANGED');
  // A booking of the facility left behind is not judged by the new definition.
  if (row.resource_id !== change.facilityId) return out;
  if (change.capacityReduced) out.push('CAPACITY_REDUCED');
  if (change.kindChanged) out.push('KIND_CHANGED');
  if (change.availability.length === 0) out.push('AVAILABILITY_NOT_DECLARED');
  else if (!fits(row.local_start, row.local_end, change.availability))
    out.push('OUTSIDE_AVAILABILITY');
  const booked = row.local_start.slice(0, 10);
  const expired = (s: { expires_on: string | null }) =>
    s.expires_on !== null && s.expires_on < booked;
  if (change.safety.some(expired)) out.push('SAFETY_ASSERTION_EXPIRED');
  if (!change.safety.every(expired)) out.push('SAFETY_ASSERTION_UNVERIFIED');
  return out;
}

/** Claims in force at the change's recorded instant, after `after`, in start order. */
function bookingsInForce(
  tenantId: string,
  organizationId: string,
  versionId: string,
  facilityIds: string[],
  after: { startsAt: string; id: string },
): Prisma.Sql {
  const facilities = Prisma.join(
    facilityIds.map((id) => Prisma.sql`${id}::uuid`),
  );
  return Prisma.sql`
    SELECT r.id, r.version_id, r.slot_no, r.resource_id,
           lower(r.during) AS starts_at, upper(r.during) AS ends_at,
           to_char(lower(r.during) AT TIME ZONE tv.school_timezone,
                   'YYYY-MM-DD HH24:MI:SS') AS local_start,
           to_char(upper(r.during) AT TIME ZONE tv.school_timezone,
                   'YYYY-MM-DD HH24:MI:SS') AS local_end
      FROM public.academic_resource_versions av
      JOIN public.timetable_reservations r ON upper(r.during) > av.published_at
      JOIN public.timetable_versions tv
        ON tv.id = r.version_id
       AND tv.tenant_id = r.tenant_id
       AND tv.organization_id = r.organization_id
     WHERE av.id = ${versionId}::uuid
       AND av.tenant_id = ${tenantId}::uuid
       AND av.organization_id = ${organizationId}::uuid
       AND r.tenant_id = ${tenantId}::uuid
       AND r.organization_id = ${organizationId}::uuid
       AND r.resource_kind IN ('room', 'resource')
       AND r.resource_id IN (${facilities})
       AND r.created_at <= av.published_at
       AND (r.released_at IS NULL OR r.released_at > av.published_at)
       AND (upper(r.during) AT TIME ZONE tv.school_timezone)
           > av.effective_from::timestamp
       AND NOT EXISTS (
             SELECT 1 FROM public.timetable_withdrawals w
              WHERE w.tenant_id = r.tenant_id
                AND w.organization_id = r.organization_id
                AND w.version_id = r.version_id
                AND w.created_at <= av.published_at
                AND w.effective_at <= av.published_at)
       AND (lower(r.during), r.id)
           > (${after.startsAt}::timestamptz, ${after.id}::uuid)
     ORDER BY lower(r.during), r.id
     LIMIT ${READ_SIZE}::int`;
}

function toBooking(
  row: ReservationRow,
  why: RevalidationReason[],
): AcademicResourceBookingDto {
  return {
    reservation_id: row.id,
    timetable_version_id: row.version_id,
    slot_no: row.slot_no,
    facility_id: row.resource_id,
    starts_at: new Date(row.starts_at).toISOString(),
    ends_at: new Date(row.ends_at).toISOString(),
    reasons: why,
  };
}

/** What `current`, compared with the version it superseded, invalidates. */
export async function revalidationFor(
  db: PrismaService,
  tenantId: string,
  organizationId: string,
  current: LinkedResourceRow,
): Promise<AcademicResourceRevalidationDto> {
  const facilityId = current.facility_id;
  // Without a room link nothing can be matched: never answer an empty list.
  if (!facilityId) {
    return { state: 'NOT_DETERMINABLE', code: FACILITY_NOT_LINKED };
  }
  const previous = await db.academic_resource_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      resource_key: current.resource_key,
      version_no: current.version_no - 1,
    },
    select: { facility_id: true, capacity: true, resource_kind: true },
  });
  if (!previous) throw academicVersionNotFound('Resource');
  const change: Judged = {
    facilityId,
    linkChanged: previous.facility_id !== facilityId,
    capacityReduced: current.capacity < previous.capacity,
    kindChanged: current.resource_kind !== previous.resource_kind,
    availability: windowsOf(current.availability),
    safety: assertionsOf(current.safety_assertions),
  };
  const facilityIds = [facilityId];
  if (previous.facility_id && change.linkChanged) {
    facilityIds.push(previous.facility_id);
  }
  const found: AcademicResourceBookingDto[] = [];
  let after = {
    startsAt: '-infinity',
    id: '00000000-0000-0000-0000-000000000000',
  };
  for (;;) {
    const rows = await db.$queryRaw<ReservationRow[]>(
      bookingsInForce(tenantId, organizationId, current.id, facilityIds, after),
    );
    for (const row of rows) {
      const why = reasons(row, change);
      if (why.length > 0) found.push(toBooking(row, why));
    }
    if (found.length > REVALIDATION_LIMIT || rows.length < READ_SIZE) break;
    const last = rows[rows.length - 1];
    after = { startsAt: new Date(last.starts_at).toISOString(), id: last.id };
  }
  return {
    state: 'DETERMINED',
    as_of: current.published_at.toISOString(),
    limit: REVALIDATION_LIMIT,
    has_more: found.length > REVALIDATION_LIMIT,
    bookings: found.slice(0, REVALIDATION_LIMIT),
  };
}
