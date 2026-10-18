import { BadRequestException } from '@nestjs/common';

export interface CalendarDateFilter {
  gte?: Date;
  lte?: Date;
}

/** Build an ordered `@db.Date` range from strict YYYY-MM-DD date keys. */
export function invoiceCalendarDateRange(
  start?: string,
  end?: string,
): CalendarDateFilter | undefined {
  for (const value of [start, end]) {
    if (value && !isCalendarDateKey(value)) {
      throw new BadRequestException('Dates must use valid YYYY-MM-DD keys');
    }
  }
  if (start && end && start > end) {
    throw new BadRequestException(
      'Start date must be before or equal to end date',
    );
  }
  if (!start && !end) return undefined;
  return {
    ...(start ? { gte: new Date(`${start}T00:00:00.000Z`) } : {}),
    ...(end ? { lte: new Date(`${end}T00:00:00.000Z`) } : {}),
  };
}

function isCalendarDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const probe = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(probe.getTime()) && probe.toISOString().slice(0, 10) === value
  );
}
