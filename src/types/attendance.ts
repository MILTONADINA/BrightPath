/**
 * Attendance type definitions
 */

export interface AttendanceRecord {
  id: string;
  student_id: string;
  status: "present" | "absent" | "late" | "excused";
  students?: {
    admission_number?: string;
    profiles?: {
      full_name?: string;
    } | null;
  } | null;
  attendance_sessions?: {
    date?: string;
    class_section_id?: string;
    session_type?: string;
  } | null;
}

export interface AttendanceSummary {
  student_id: string;
  name: string;
  admission_number: string;
  present: number;
  absent: number;
  late: number;
  total: number;
}

export interface AttendanceSession {
  id: string;
  date: string;
  class_section_id: string;
  session_type: string;
  created_at: string;
  updated_at: string;
}

