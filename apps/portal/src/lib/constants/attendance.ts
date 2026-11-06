import { APP_ROLES } from "@brightpath/shared/roles";

export const ATTENDANCE_STATUSES = [
  { value: "present", label: "Present", color: "text-green-600 bg-green-50" },
  { value: "absent", label: "Absent", color: "text-red-600 bg-red-50" },
  { value: "late", label: "Late", color: "text-orange-600 bg-orange-50" },
  { value: "excused", label: "Excused", color: "text-blue-600 bg-blue-50" },
  { value: "half_day", label: "Half day", color: "text-yellow-700 bg-yellow-50" },
] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]["value"];

export const ATTENDANCE_STATUS_VALUES = {
  PRESENT: "present",
  ABSENT: "absent",
  LATE: "late",
  EXCUSED: "excused",
  HALF_DAY: "half_day",
} as const;

/**
 * Roles that may read school-wide attendance figures (school total and trend
 * line). Mirrors backend ATTENDANCE_SCHOOL_WIDE_READ_ROLES in
 * backend/src/attendance/attendance-access.ts. Presentation gate only: the
 * backend stays authoritative. INV-TENANCY-020.
 */
export const SCHOOL_WIDE_ATTENDANCE_ROLES: readonly string[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.SENIOR_MASTER,
];

export function isAttendanceStatus(value: string): value is AttendanceStatus {
  return ATTENDANCE_STATUSES.some((s) => s.value === value);
}

/** Human label for a wire status; an unknown status stays verbatim, never hidden. */
export function attendanceStatusDisplay(status: string): string {
  return ATTENDANCE_STATUSES.find((s) => s.value === status)?.label ?? status;
}
