import { Prisma } from '@prisma/client';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  FACILITY_NOT_LINKED,
  type AcademicResourceBookingDto,
  type AcademicResourceRevalidationDto,
  type RevalidationReason,
} from './academic-resource-version-facility.dto';
import type { LinkedResourceRow } from './academic-resource-version-facility.helper';
import { fromDbDate } from './academic-version-common.helper';
import type { RecordBoundaryResourcePublishDto } from './dto/record-boundary-resource.dto';

/**
 * The future bookings a superseding edit invalidates (FR-038). Nothing is stored
 * or rewritten: the list is read from the timetable versions, bounded by the
 * recorded instant of the change, so the same change answers the same list. A
 * timetable write in flight at that instant is the exception the clause states.
 */
export const REVALIDATION_LIMIT = 100;
const READ_SIZE = 500;
const DEFINITION_READ_SIZE = 100;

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
  effectiveFrom: string;
  capacity: number;
  kind: string;
  availability: Window[];
  safety: Array<{ expires_on: string | null }>;
}

/** What an earlier version of the resource said, and from which day. */
interface Definition {
  version_no: number;
  from: string;
  facility_id: string | null;
  capacity: number;
  resource_kind: string;
}

/** Every version appended before `current`, newest first. */
async function earlierDefinitions(
  db: PrismaService,
  tenantId: string,
  organizationId: string,
  current: LinkedResourceRow,
): Promise<Definition[]> {
  const all: Definition[] = [];
  let below = current.version_no;
  for (;;) {
    const page = await db.academic_resource_versions.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        resource_key: current.resource_key,
        version_no: { lt: below },
      },
      select: {
        version_no: true,
        effective_from: true,
        facility_id: true,
        capacity: true,
        resource_kind: true,
      },
      orderBy: { version_no: 'desc' },
      take: DEFINITION_READ_SIZE,
    });
    // A partial history would pass bookings: past the ceiling nothing is judged.
    assertMaterializationWithinLimit(
      all.length,
      page.length,
      'academic resource earlier versions',
    );
    all.push(
      ...page.map((v) => ({ ...v, from: fromDbDate(v.effective_from) })),
    );
    if (page.length < DEFINITION_READ_SIZE) return all;
    below = page[page.length - 1].version_no;
  }
}

/**
 * What governed the booking before the change: the newest earlier version in force
 * on the first day the new one reaches, and the newest one in force when the
 * booking ends. Undefined where no earlier version was in force (FR-038).
 */
function governing(
  row: ReservationRow,
  earlier: Definition[],
  effectiveFrom: string,
): Array<Definition | undefined> {
  const day = row.local_start.slice(0, 10);
  const first = day > effectiveFrom ? day : effectiveFrom;
  return [
    earlier.find((v) => v.from <= first),
    earlier.find((v) => row.local_end > `${v.from} 00:00:00`),
  ];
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

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const text = (value: Prisma.JsonValue | undefined): string =>
  typeof value === 'string' ? value : '';

const windowsOf = (value: Prisma.JsonValue): Window[] =>
  records(value).map((w) => ({
    weekday: typeof w.weekday === 'number' ? w.weekday : 0,
    starts_at: text(w.starts_at),
    ends_at: text(w.ends_at),
  }));

/** Every stored item counts: one that cannot be read is an unverified assertion. */
const assertionsOf = (value: Prisma.JsonValue): Judged['safety'] =>
  (Array.isArray(value) ? value : []).map((item) => {
    const expiry = records([item])[0]?.expires_on;
    return { expires_on: typeof expiry === 'string' ? expiry : null };
  });

/** Whether the whole school-local interval lies inside the weekday windows. */
function fits(start: string, end: string, windows: Window[]): boolean {
  const day = start.slice(0, 10);
  if (end.slice(0, 10) !== day) return false;
  const weekday = ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  let reach = start.slice(11);
  // A window whose times cannot be read covers nothing, so it passes no booking.
  for (const w of windows
    .filter((item) => item.weekday === weekday)
    .filter((item) => TIME.test(item.starts_at) && TIME.test(item.ends_at))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
    const opens = `${w.starts_at}:00`;
    const closes = `${w.ends_at}:00`;
    if (opens <= reach && closes > reach) reach = closes;
  }
  return reach >= end.slice(11);
}

function reasons(
  row: ReservationRow,
  change: Judged,
  before: Array<Definition | undefined>,
): RevalidationReason[] {
  const out: RevalidationReason[] = [];
  if (before.some((v) => v?.facility_id !== change.facilityId))
    out.push('FACILITY_LINK_CHANGED');
  // A booking of another room counts only if that room governed its date, and is
  // not judged by the new definition.
  if (row.resource_id !== change.facilityId) {
    return before.some((v) => v?.facility_id === row.resource_id) ? out : [];
  }
  if (before.some((v) => v && change.capacity < v.capacity))
    out.push('CAPACITY_REDUCED');
  if (before.some((v) => v && change.kind !== v.resource_kind))
    out.push('KIND_CHANGED');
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

/** The booking with its reasons, or nothing when the change leaves it valid. */
function invalidated(
  row: ReservationRow,
  change: Judged,
  earlier: Definition[],
): AcademicResourceBookingDto[] {
  const before = governing(row, earlier, change.effectiveFrom);
  const why = reasons(row, change, before);
  return why.length > 0 ? [toBooking(row, why)] : [];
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

/** What `current` invalidates, compared with what governed each booking before it. */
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
  const earlier = await earlierDefinitions(
    db,
    tenantId,
    organizationId,
    current,
  );
  const change: Judged = {
    facilityId,
    effectiveFrom: fromDbDate(current.effective_from),
    capacity: current.capacity,
    kind: current.resource_kind,
    availability: windowsOf(current.availability),
    safety: assertionsOf(current.safety_assertions),
  };
  const facilityIds = [
    ...new Set([
      facilityId,
      ...earlier.flatMap((v) => (v.facility_id ? [v.facility_id] : [])),
    ]),
  ];
  let found: AcademicResourceBookingDto[] = [];
  let after = {
    startsAt: '-infinity',
    id: '00000000-0000-0000-0000-000000000000',
  };
  for (;;) {
    const rows = await db.$queryRaw<ReservationRow[]>(
      bookingsInForce(tenantId, organizationId, current.id, facilityIds, after),
    );
    // Re-bounded as it grows: one past the bound is all `has_more` needs.
    found = found
      .concat(rows.flatMap((row) => invalidated(row, change, earlier)))
      .slice(0, REVALIDATION_LIMIT + 1);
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
