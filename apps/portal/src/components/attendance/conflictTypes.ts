/**
 * Shared types for conflict resolution components
 */

export interface AttendanceRecord {
  student_id: string;
  student_name?: string;
  // Raw wire status: a server row outside the known set stays visible.
  status: string;
  remarks?: string | null;
}

export interface ConflictEntry {
  local: AttendanceRecord;
  server: AttendanceRecord;
  differences: { field: string; local: string; server: string }[];
}

export type StatusIconFn = (status: string) => React.ReactNode;
export type StatusBadgeFn = (status: string) => React.ReactNode;
