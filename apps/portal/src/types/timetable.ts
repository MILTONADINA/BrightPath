/**
 * Comprehensive TypeScript interfaces for Timetable functionality
 * Properly typed to match Supabase query results
 * Updated to match actual database schema: timetable_entries table
 */

import { Database } from "@/integrations/supabase/types";

// Base types from database - using actual timetable_entries table
export type TimetableEntryRow = Database["public"]["Tables"]["timetable_entries"]["Row"];
export type TimetableEntryInsert = Database["public"]["Tables"]["timetable_entries"]["Insert"];

// Backward compatibility aliases
export type TimetableSlotRow = TimetableEntryRow;
export type TimetableSlotInsert = TimetableEntryInsert;

// Extended types with relations for queries
export interface ClassBasic {
  id: string;
  name: string;
  grade_levels?: {
    name: string;
  } | null;
}

export interface SubjectBasic {
  id: string;
  name: string;
  code: string;
}

export interface ProfileBasic {
  id: string;
  full_name: string;
  email: string;
}

export interface TermBasic {
  id: string;
  name: string;
}

// Timetable entry with full details (for display)
// Matches actual database schema: timetable_entries
export interface TimetableEntryWithDetails {
  id: string;
  timetable_id: string;
  class_id: string;
  subject_id: string;
  teacher_id: string | null;
  room: string | null;
  day_of_week: string; // 'monday', 'tuesday', etc. (VARCHAR, not integer)
  period_number: number;
  start_time: string;
  end_time: string;
  notes: string | null;
  tenant_id: string;
  created_at: string;
  updated_at: string;
  classes: ClassBasic | null;
  subjects: SubjectBasic | null;
  staff?: {
    id: string;
    profile_id: string | null;
    profiles?: ProfileBasic | null;
  } | null;
}

// Backward compatibility alias
export type TimetableSlotWithDetails = TimetableEntryWithDetails;

// Form data for creating/updating entries
export interface TimetableEntryFormData {
  timetable_id: string;
  class_id: string;
  subject_id: string; // NOT NULL in database
  teacher_id: string | null;
  room: string | null;
  day_of_week: string; // 'monday', 'tuesday', etc. (VARCHAR)
  period_number: number;
  start_time: string;
  end_time: string;
  notes?: string | null;
}

// Backward compatibility alias
export type TimetableSlotFormData = TimetableEntryFormData;

// Timetable generation types
export interface TimeSlot {
  dayOfWeek: number | string; // Can be number (1-7) or string ('monday', etc.)
  startTime: string;
  endTime: string;
}

export interface ClassAssignment {
  classId: string;
  subjectId: string; // Changed from courseId to subjectId
  teacherId: string;
  room?: string;
}

export interface ScheduledSlot extends TimeSlot {
  assignment: ClassAssignment;
}

export interface GenerationConfig {
  academicYearId: string;
  termId: string;
  schoolId: string;
  startTime: string;
  endTime: string;
  periodDuration: number;
  breakTime: Array<{ start: string; duration: number }>;
  lunchTime: { start: string; duration: number };
  daysOfWeek: number[] | string[]; // Can be numbers or day names
  subjectHoursPerWeek: Record<string, number>;
  avoidEarlyMorning: string[];
  avoidLateAfternoon: string[];
  preferConsecutive: string[];
}

export interface GenerationStatistics {
  totalSlots: number;
  assignedSlots: number;
  utilizationRate: number;
}

export interface GenerationResult {
  success: boolean;
  assignments: ScheduledSlot[];
  conflicts: string[];
  warnings: string[];
  statistics: GenerationStatistics;
}

// Conflict types
export interface ConflictSlot {
  day: string;
  time: string;
  class?: string;
  subject: string;
}

export interface TeacherConflict {
  type: "teacher_overlap";
  severity: "high" | "medium" | "low";
  teacher: string;
  slots: ConflictSlot[];
}

export interface RoomConflict {
  type: "room_overlap";
  severity: "high" | "medium" | "low";
  room: string;
  slots: ConflictSlot[];
}

export interface ClassNoBreakConflict {
  type: "class_no_break";
  severity: "high" | "medium" | "low";
  class: string;
  slots: ConflictSlot[];
}

export type TimetableConflict = TeacherConflict | RoomConflict | ClassNoBreakConflict;

// Day of week utilities - updated to use string values
export const DAYS_OF_WEEK = [
  { value: "monday", label: "Monday" },
  { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" },
  { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" },
  { value: "saturday", label: "Saturday" },
  { value: "sunday", label: "Sunday" },
] as const;

export const STANDARD_PERIODS = [
  { start_time: "08:00", end_time: "08:40", label: "Period 1 (8:00 - 8:40)" },
  { start_time: "08:40", end_time: "09:20", label: "Period 2 (8:40 - 9:20)" },
  { start_time: "09:20", end_time: "10:00", label: "Period 3 (9:20 - 10:00)" },
  { start_time: "10:00", end_time: "10:20", label: "Break (10:00 - 10:20)" },
  { start_time: "10:20", end_time: "11:00", label: "Period 4 (10:20 - 11:00)" },
  { start_time: "11:00", end_time: "11:40", label: "Period 5 (11:00 - 11:40)" },
  { start_time: "11:40", end_time: "12:20", label: "Period 6 (11:40 - 12:20)" },
  { start_time: "12:20", end_time: "13:00", label: "Lunch (12:20 - 13:00)" },
  { start_time: "13:00", end_time: "13:40", label: "Period 7 (13:00 - 13:40)" },
  { start_time: "13:40", end_time: "14:20", label: "Period 8 (13:40 - 14:20)" },
] as const;
