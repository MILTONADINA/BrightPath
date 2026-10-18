import { fromZonedTime, toZonedTime } from "date-fns-tz";

import { localDateLabel } from "@/lib/db-calendar-date";

const WALL_CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Build the assignment deadline from the school's calendar and wall clock. */
export function assignmentDueInstant(
  dueDate: Date,
  dueTime: string,
  timezone: string,
): string {
  const day = localDateLabel(dueDate);
  if (!day || !WALL_CLOCK.test(dueTime)) {
    throw new Error("Invalid assignment deadline");
  }
  return fromZonedTime(`${day}T${dueTime}:00`, timezone).toISOString();
}

/** Recover picker values in the school's zone when editing an assignment. */
export function assignmentDueFormValues(
  dueInstant: string,
  timezone: string,
): { dueDate: Date; dueTime: string } {
  const zoned = toZonedTime(new Date(dueInstant), timezone);
  const dueDate = new Date(
    zoned.getFullYear(),
    zoned.getMonth(),
    zoned.getDate(),
  );
  const dueTime = `${String(zoned.getHours()).padStart(2, "0")}:${String(
    zoned.getMinutes(),
  ).padStart(2, "0")}`;
  return { dueDate, dueTime };
}

/** A due day is disabled only when it precedes the tenant's current day. */
export function isAssignmentDueDateDisabled(date: Date, tenantDay: string) {
  const day = localDateLabel(date);
  return day === null || day < tenantDay;
}
