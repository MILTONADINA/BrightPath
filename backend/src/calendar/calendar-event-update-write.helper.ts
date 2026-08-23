import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';

type CalendarUpdateData = Parameters<
  PrismaService['calendar_events']['update']
>[0]['data'];

/**
 * Serialize partial date patches on the event identity, then merge each patch
 * over the latest committed dates before writing. Two requests that separately
 * move start and end can no longer both validate against a stale row and leave
 * an inverted interval (INV-CONC-001).
 */
export function updateCalendarEventAtomically(
  prisma: PrismaService,
  eventId: string,
  tenantId: string,
  data: CalendarUpdateData,
  dates: { startDate?: Date; endDate?: Date },
) {
  return withNaturalKeyLock(
    prisma,
    'calendar-event-update',
    [tenantId, eventId],
    async (tx) => {
      if (dates.startDate !== undefined || dates.endDate !== undefined) {
        const current = await tx.calendar_events.findFirst({
          where: { id: eventId, tenant_id: tenantId },
          select: { start_date: true, end_date: true },
        });
        if (!current) throw new NotFoundException('Calendar event not found');
        const start = dates.startDate ?? current.start_date;
        const end = dates.endDate ?? current.end_date;
        if (end.getTime() < start.getTime()) {
          throw new BadRequestException(
            'end_date must be on or after start_date',
          );
        }
      }
      return tx.calendar_events.update({
        where: { id: eventId, tenant_id: tenantId },
        data,
      });
    },
  );
}
