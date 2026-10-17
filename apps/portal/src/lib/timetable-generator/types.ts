export interface GenerationConfig {
  academicYearId: string;
  termId: string;
  schoolId: string;
  // Time configuration
  startTime: string; // e.g., "08:00"
  endTime: string; // e.g., "15:30"
  periodDuration: number; // minutes
  breakTime?: { start: string; duration: number }[];
  lunchTime?: { start: string; duration: number };
  daysOfWeek: number[]; // 1-7 (Monday-Sunday)

  // Subject requirements
  subjectHoursPerWeek: Record<string, number>; // courseId -> hours

  // Preferences (soft constraints)
  avoidEarlyMorning?: string[]; // courseIds
  avoidLateAfternoon?: string[]; // courseIds
  preferConsecutive?: string[]; // courseIds (for labs, practicals)
}

export interface TimeSlot {
  day: number;
  startTime: string;
  endTime: string;
}

export interface Assignment {
  classSectionId: string;
  courseId: string;
  teacherId: string;
  room: string | null;
  slot: TimeSlot;
}

// Internal interfaces for data types
export interface ClassSectionData {
  id: string;
  name: string;
  program_id: string;
  enrollments?: { count: number }[];
}

export interface CourseData {
  id: string;
  name: string;
  code?: string;
  program_id: string;
}

export interface TeacherData {
  profile_id: string;
}

export interface RequirementData {
  classSectionId: string;
  className: string;
  courseId: string;
  courseName: string;
  hoursNeeded: number;
  priority: number;
  classSize: number;
}

export interface GenerationResult {
  success: boolean;
  assignments: Assignment[];
  conflicts: string[];
  warnings: string[];
  statistics: {
    totalSlots: number;
    assignedSlots: number;
    utilizationRate: number;
  };
}

/**
 * Legacy interface for simpler timetable generation
 * @deprecated Use GenerationConfig and generateTimetable instead
 */
export interface LegacyTimeSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

/**
 * Legacy interface for assignments
 * @deprecated Use Assignment interface instead
 */
export interface LegacyAssignment {
  classId: string;
  courseId: string;
  teacherId: string;
  room?: string;
}

/**
 * Legacy scheduled slot interface
 */
export interface ScheduledSlot extends LegacyTimeSlot {
  assignment: LegacyAssignment;
}

/**
 * Legacy generation config
 * @deprecated Use GenerationConfig instead
 */
export interface LegacyGenerationConfig {
  termId: string;
  classAssignments: LegacyAssignment[];
  availableSlots: LegacyTimeSlot[];
  constraints?: Array<{
    type:
      | "teacher_conflict"
      | "room_conflict"
      | "class_conflict"
      | "teacher_availability";
    check: (
      assignment: LegacyAssignment,
      slot: LegacyTimeSlot,
      existing: ScheduledSlot[]
    ) => boolean;
  }>;
}
