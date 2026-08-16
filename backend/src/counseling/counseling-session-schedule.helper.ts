import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { toDateOnly, toTime } from './counseling.helpers';

interface ScheduleAliases {
  date?: string;
  session_date?: string;
  session_time?: string;
}

function localParts(instant: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return {
    date: `${value('year')}-${value('month')}-${value('day')}`,
    time: `${value('hour')}:${value('minute')}:${value('second')}`,
  };
}

/** Normalize both create and reschedule aliases using the tenant wall clock. */
export async function normalizeCounselingSchedule(
  prisma: PrismaService,
  tenantId: string,
  input: ScheduleAliases,
  fallbackDate?: string,
) {
  const fromInstant = input.date
    ? localParts(
        input.date,
        await resolveTenantTimezone(prisma, tenantId),
      )
    : undefined;
  const date = input.session_date ?? fromInstant?.date ?? fallbackDate;
  const time = input.session_time ?? fromInstant?.time;
  return {
    ...(date ? { sessionDate: toDateOnly(date) } : {}),
    ...(time ? { sessionTime: toTime(time) } : {}),
  };
}
