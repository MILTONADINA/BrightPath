import {
  calendarDayInTimeZone,
  shiftCalendarDay,
} from "../_shared/tenant-calendar.ts";
export { calendarDayInTimeZone, shiftCalendarDay };

export interface DueWindowRule {
  days_before_due?: number | null;
  days_after_due?: number | null;
}

export function resolveRuleDueDate(
  rule: DueWindowRule,
  tenantToday: string,
): string | null {
  if (rule.days_before_due != null) {
    return shiftCalendarDay(tenantToday, rule.days_before_due);
  }
  if (rule.days_after_due != null) {
    return shiftCalendarDay(tenantToday, -rule.days_after_due);
  }
  return null;
}
