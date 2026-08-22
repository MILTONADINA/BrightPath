import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

const CALENDAR_EVENT_PAGE_SIZE = 200;

type CalendarEventRow = Prisma.calendar_eventsGetPayload<object>;

/** Exhaust stable event pages before a caller filters or slices the result. */
export async function loadCompleteCalendarEventRows(
  prisma: PrismaService,
  where: Prisma.calendar_eventsWhereInput,
): Promise<CalendarEventRow[]> {
  const complete: CalendarEventRow[] = [];
  let cursor: CreatedAtCursor | null = null;

  for (;;) {
    const page: CalendarEventRow[] = await prisma.calendar_events.findMany({
      // prisma-scan-allow-unbounded: this query supplies a stable 200-row cursor.
      // INV-TRUTH-004: only exhausting every page makes conflict filtering true.
      where,
      orderBy: [{ start_date: 'asc' }, { id: 'asc' }],
      take: CALENDAR_EVENT_PAGE_SIZE,
      ...createdAtCursorArgs(cursor),
    });
    assertMaterializationWithinLimit(
      complete.length,
      page.length,
      'calendar-event completeness read',
    );
    complete.push(...page);
    if (page.length < CALENDAR_EVENT_PAGE_SIZE) return complete;
    cursor = { id: page[page.length - 1].id };
  }
}
