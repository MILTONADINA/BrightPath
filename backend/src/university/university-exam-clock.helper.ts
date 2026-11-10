/**
 * FR-005 clock provenance for tertiary exam registrations. The authoritative
 * instant is the server UTC clock; the school-local wall time and timezone are
 * derived from the tenant's configured timezone (tenants.timezone), so a client
 * cannot supply or substitute any of these values.
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const EXAM_CALENDAR_ID = 'gregorian';
export const EXAM_CLOCK_SOURCE = 'server_utc';

export interface ExamClockProvenance {
  registered_instant: Date;
  registered_local_time: Date;
  clock_timezone: string;
  calendar_id: string;
  clock_source: string;
}

/**
 * Derive instant, school-local wall time (stored as the UTC-representation of
 * its components, matching the `timestamp` column), timezone and source.
 */
export function buildExamClockProvenance(
  now: Date,
  timezone: string,
): ExamClockProvenance {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(now);
  } catch {
    throw new BadRequestException('School timezone is not a valid IANA zone');
  }
  const part = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === type)?.value);
  const registeredLocalTime = new Date(
    Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour'),
      part('minute'),
      part('second'),
    ),
  );
  return {
    registered_instant: now,
    registered_local_time: registeredLocalTime,
    clock_timezone: timezone,
    calendar_id: EXAM_CALENDAR_ID,
    clock_source: EXAM_CLOCK_SOURCE,
  };
}

/** Read the tenant timezone (tenant-scoped) and build the provenance. */
export async function examClockFor(
  prisma: PrismaService,
  tenantId: string,
  now: Date = new Date(),
): Promise<ExamClockProvenance> {
  const tenant = await prisma.tenants.findFirst({
    where: { id: tenantId },
    select: { timezone: true },
  });
  if (!tenant) throw new NotFoundException('Tenant not found');
  return buildExamClockProvenance(now, tenant.timezone);
}
