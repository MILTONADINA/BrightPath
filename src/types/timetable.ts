/**
 * Comprehensive TypeScript interfaces for Timetable functionality
 * Properly typed to match Supabase query results
 */

import { Database } from "@/integrations/supabase/types";

// Base types from database
export type TimetableSlotRow = Database["public"]["Tables"]["timetable_slots"]["Row"];
export type TimetableSlotInsert = Database["public"]["Tables"]["timetable_slots"]["Insert"];

// Extended types with relations for queries
export interface ClassSectionBasic {
  id: string;
  name: string;
  programs?: {
    name: string;
  } | null;
}

export interface CourseBasic {
  id: string;
  name: string;
  code: string;
  credits?: number | null;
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

// Timetable slot with full details (for display)
export interface TimetableSlotWithDetails {
  id: string;
  class_section_id: string;
  course_id: string;
  teacher_id: string | null;
  room: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  term_id: string;
  created_at: string;
  class_sections: ClassSectionBasic | null;
  courses: CourseBasic | null;
  profiles: ProfileBasic | null;
}

// Form data for creating/updating slots
export interface TimetableSlotFormData {
  class_section_id: string;
  course_id: string | null;
  teacher_id: string | null;
  room: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  term_id: string;
}

// Timetable generation types
export interface TimeSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface ClassAssignment {
  classId: string;
  courseId: string;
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
  daysOfWeek: number[];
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

// Day of week utilities
export const DAYS_OF_WEEK = [
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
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
