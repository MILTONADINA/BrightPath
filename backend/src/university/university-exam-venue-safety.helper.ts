/**
 * FR-009 venue schedulability. A venue admits a timetable session only while
 * it is active, has positive capacity, and current unwithdrawn evidence of
 * every required kind covers the session's school-local interval. Capacity
 * alone is never sufficient evidence.
 */
import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export const REQUIRED_VENUE_EVIDENCE = [
  'accessibility',
  'safety_inspection',
  'power',
  'equipment',
] as const;

interface VenueSessionInput {
  exam_venue_id?: string;
  exam_date: string;
  start_time: string;
  end_time: string;
}

/** Offset (ms) of a timezone from UTC at an instant: local wall minus UTC. */
function zoneOffsetMs(epochMs: number, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(epochMs));
  const get = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === type)?.value);
  const wallAsUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return wallAsUtc - Math.floor(epochMs / 1000) * 1000;
}

/**
 * Canonical instant of a school-local `YYYY-MM-DD` + `HH:mm[:ss]` wall time in
 * the given IANA timezone. Two passes settle the offset across DST changes.
 */
export function localWallTimeToInstant(
  date: string,
  time: string,
  timezone: string,
): Date {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  const [hour, minute, second = 0] = time.split(':').map(Number);
  const wall = Date.UTC(year, month - 1, day, hour, minute, second);
  const first = wall - zoneOffsetMs(wall, timezone);
  return new Date(wall - zoneOffsetMs(first, timezone));
}

/**
 * Tenant-scoped venue lookup plus the FR-009 schedulability gate. No-op when
 * no venue is given (an unvenued slot carries no venue evidence).
 */
export async function assertExamVenueSchedulable(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  dto: VenueSessionInput,
): Promise<void> {
  if (!dto.exam_venue_id) return;
  const venue = await prisma.university_exam_venues.findFirst({
    where: { id: dto.exam_venue_id, tenant_id: tenantId },
    select: { id: true, capacity: true, is_active: true },
  });
  if (!venue) {
    throw new NotFoundException('Exam venue not found for this tenant');
  }
  if (!venue.is_active || !venue.capacity || venue.capacity < 1) {
    throw new ConflictException('Exam venue is not schedulable');
  }
  const tenant = await prisma.tenants.findFirst({
    where: { id: tenantId },
    select: { timezone: true },
  });
  if (!tenant) throw new NotFoundException('Tenant not found');
  const start = localWallTimeToInstant(
    dto.exam_date,
    dto.start_time,
    tenant.timezone,
  );
  const end = localWallTimeToInstant(
    dto.exam_date,
    dto.end_time,
    tenant.timezone,
  );
  // Coverage is a database aggregate over the required kinds only, so no
  // read cap can hide a kind and report it missing (or present).
  const kinds = await prisma.university_exam_venue_evidence.groupBy({
    by: ['evidence_kind'],
    where: {
      tenant_id: tenantId,
      exam_venue_id: dto.exam_venue_id,
      withdrawn_at: null,
      valid_from: { lte: start },
      valid_until: { gte: end },
      evidence_kind: { in: [...REQUIRED_VENUE_EVIDENCE] },
    },
    orderBy: { evidence_kind: 'asc' },
  });
  const covered = new Set(kinds.map((row) => row.evidence_kind));
  const missing = REQUIRED_VENUE_EVIDENCE.filter((kind) => !covered.has(kind));
  if (missing.length > 0) {
    throw new ConflictException(
      `Exam venue lacks current evidence for: ${missing.join(', ')}`,
    );
  }
}
