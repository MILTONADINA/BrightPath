/**
 * Shared types for conflict resolution components
 */

import { AttendanceStatus } from "@/lib/constants/attendance";

export interface AttendanceRecord {
  student_id: string;
  student_name?: string;
  status: AttendanceStatus;
  remarks?: string | null;
}

export interface ConflictEntry {
  local: AttendanceRecord;
  server: AttendanceRecord;
  differences: { field: string; local: string; server: string }[];
}

export type StatusIconFn = (status: string) => React.ReactNode;
export type StatusBadgeFn = (status: string) => React.ReactNode;
