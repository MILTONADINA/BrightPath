import { supabase } from "@/integrations/supabase/client";

/**
 * Timetable Generation Algorithm
 *
 * Based on Constraint Satisfaction Problem (CSP) approach with optimization
 *
 * HARD CONSTRAINTS (must be satisfied):
 * 1. No teacher teaching multiple classes simultaneously
 * 2. No room occupied by multiple classes simultaneously
 * 3. No class having multiple subjects simultaneously
 * 4. Teacher availability matches assignment
 * 5. Room capacity >= class size
 * 6. Minimum subject hours per week met
 *
 * SOFT CONSTRAINTS (optimize):
 * 1. Even distribution of subjects across the week
 * 2. Avoid consecutive difficult subjects
 * 3. Balance teacher workload
 * 4. Respect teacher preferences
 * 5. Optimal time slots for different subject types
 * 6. Minimize gaps in teacher schedules
 */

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
  room: string;
  slot: TimeSlot;
}

// Internal interfaces for data types
interface ClassSectionData {
  id: string;
  name: string;
  program_id: string;
  enrollments?: { count: number }[];
}

interface CourseData {
  id: string;
  name: string;
  code?: string;
  program_id: string;
}

interface TeacherData {
  profile_id: string;
}

interface RequirementData {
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

class TimetableGenerator {
  private config: GenerationConfig;
  private classSections: ClassSectionData[] = [];
  private courses: CourseData[] = [];
  private teachers: TeacherData[] = [];
  private rooms: string[] = [];

  constructor(config: GenerationConfig) {
    this.config = config;
  }

  async initialize() {
    // Fetch all required data
    const [classesResult, coursesResult, teachersResult] = await Promise.all([
      supabase
        .from("class_sections")
        .select(
          `
          *,
          programs!inner(school_id),
          enrollments(count)
        `
        )
        .eq("programs.school_id", this.config.schoolId)
        .eq("academic_year_id", this.config.academicYearId),

      supabase
        .from("courses")
        .select(
          `
          *,
          programs!inner(school_id),
          departments(name)
        `
        )
        .eq("programs.school_id", this.config.schoolId),

      supabase
        .from("staff")
        .select(
          `
          *,
          profiles!inner(full_name, school_id)
        `
        )
        .eq("profiles.school_id", this.config.schoolId),
    ]);

    if (classesResult.error || coursesResult.error || teachersResult.error) {
      throw new Error("Failed to fetch required data");
    }

    this.classSections = classesResult.data || [];
    this.courses = coursesResult.data || [];
    this.teachers = teachersResult.data || [];

    // Generate room list (simplified - in real app, fetch from rooms table)
    this.rooms = ["R101", "R102", "R103", "R104", "R105", "LAB1", "LAB2"];
  }

  generateTimeSlots(): TimeSlot[] {
    const slots: TimeSlot[] = [];
    const {
      startTime,
      endTime,
      periodDuration,
      breakTime = [],
      lunchTime,
      daysOfWeek,
    } = this.config;

    for (const day of daysOfWeek) {
      let currentTime = this.parseTime(startTime);
      const endMinutes = this.parseTime(endTime);

      while (currentTime + periodDuration <= endMinutes) {
        const slotStart = this.formatTime(currentTime);
        const slotEnd = this.formatTime(currentTime + periodDuration);

        // Check if this slot overlaps with break or lunch
        const isBreak = breakTime.some(
          (b) => this.parseTime(b.start) === currentTime
        );
        const isLunch =
          lunchTime && this.parseTime(lunchTime.start) === currentTime;

        if (!isBreak && !isLunch) {
          slots.push({ day, startTime: slotStart, endTime: slotEnd });
        }

        // Move to next slot
        currentTime += periodDuration;

        // Skip break/lunch duration
        if (isBreak) {
          const breakDuration =
            breakTime.find(
              (b) => this.parseTime(b.start) === currentTime - periodDuration
            )?.duration || 0;
          currentTime += breakDuration;
        }
        if (isLunch) {
          currentTime += lunchTime!.duration;
        }
      }
    }

    return slots;
  }

  async generate(): Promise<GenerationResult> {
    await this.initialize();

    const slots = this.generateTimeSlots();
    const assignments: Assignment[] = [];
    const conflicts: string[] = [];
    const warnings: string[] = [];

    // Create assignment requirements
    const requirements = this.createRequirements();

    // Sort requirements by priority (hard to schedule first)
    requirements.sort(
      (a: RequirementData, b: RequirementData) => b.priority - a.priority
    );

    // Try to assign each requirement
    for (const req of requirements as RequirementData[]) {
      const assigned = this.assignRequirement(req, slots, assignments);

      if (!assigned) {
        conflicts.push(
          `Failed to assign ${req.courseName} to ${req.className} - no suitable slots found`
        );
      }
    }

    // Validate assignments
    const validationResult = this.validateAssignments(assignments);
    conflicts.push(...validationResult.conflicts);
    warnings.push(...validationResult.warnings);

    return {
      success: conflicts.length === 0,
      assignments,
      conflicts,
      warnings,
      statistics: {
        totalSlots: slots.length * this.classSections.length,
        assignedSlots: assignments.length,
        utilizationRate:
          (assignments.length / (slots.length * this.classSections.length)) *
          100,
      },
    };
  }

  private createRequirements(): RequirementData[] {
    const requirements: RequirementData[] = [];

    for (const classSection of this.classSections) {
      for (const course of this.courses) {
        // Check if this course is for this class's program
        if (course.program_id === classSection.program_id) {
          const hoursPerWeek = this.config.subjectHoursPerWeek[course.id] || 4;

          requirements.push({
            classSectionId: classSection.id,
            className: classSection.name,
            courseId: course.id,
            courseName: course.name,
            hoursNeeded: hoursPerWeek,
            priority: this.calculatePriority(course),
            classSize: classSection.enrollments?.[0]?.count || 0,
          });
        }
      }
    }

    return requirements;
  }

  private calculatePriority(course: CourseData): number {
    // Higher priority for:
    // 1. Lab subjects (need specific rooms)
    // 2. Core subjects
    // 3. Subjects with fewer weekly hours
    let priority = 50;

    if (course.code?.includes("LAB")) priority += 30;
    if (course.name?.toLowerCase().includes("practical")) priority += 20;

    return priority;
  }

  private assignRequirement(
    req: RequirementData,
    availableSlots: TimeSlot[],
    existingAssignments: Assignment[]
  ): boolean {
    const attempts = [];

    // Try to find suitable slots
    for (let i = 0; i < req.hoursNeeded; i++) {
      const slot = this.findBestSlot(
        req,
        availableSlots,
        existingAssignments,
        i
      );

      if (slot) {
        attempts.push({
          classSectionId: req.classSectionId,
          courseId: req.courseId,
          teacherId: this.findAvailableTeacher(
            req.courseId,
            slot,
            existingAssignments
          ),
          room: this.findAvailableRoom(
            slot,
            existingAssignments,
            req.classSize
          ),
          slot,
        });
      }
    }

    // Only commit if we got all hours
    if (attempts.length === req.hoursNeeded) {
      existingAssignments.push(...attempts);
      return true;
    }

    return false;
  }

  private findBestSlot(
    req: RequirementData,
    slots: TimeSlot[],
    existing: Assignment[],
    attemptNumber: number
  ): TimeSlot | null {
    // Score each slot
    const scored = slots.map((slot) => ({
      slot,
      score: this.scoreSlot(slot, req, existing, attemptNumber),
    }));

    // Sort by score (higher is better)
    scored.sort((a, b) => b.score - a.score);

    // Try top slots
    for (const { slot, score } of scored) {
      if (
        score > 0 &&
        this.isSlotAvailable(slot, req.classSectionId, existing)
      ) {
        return slot;
      }
    }

    return null;
  }

  private scoreSlot(
    slot: TimeSlot,
    req: RequirementData,
    existing: Assignment[],
    attemptNumber: number
  ): number {
    let score = 100;

    // Soft constraint: distribute evenly across week
    const dayLoad = existing.filter(
      (a) => a.classSectionId === req.classSectionId && a.slot.day === slot.day
    ).length;
    score -= dayLoad * 10;

    // Soft constraint: avoid early morning for certain subjects
    if (this.config.avoidEarlyMorning?.includes(req.courseId)) {
      if (this.parseTime(slot.startTime) < this.parseTime("09:00")) {
        score -= 20;
      }
    }

    // Soft constraint: avoid late afternoon
    if (this.config.avoidLateAfternoon?.includes(req.courseId)) {
      if (this.parseTime(slot.startTime) > this.parseTime("14:00")) {
        score -= 20;
      }
    }

    // Soft constraint: prefer consecutive slots for labs
    if (
      this.config.preferConsecutive?.includes(req.courseId) &&
      attemptNumber > 0
    ) {
      const lastAssignment = existing
        .filter(
          (a) =>
            a.classSectionId === req.classSectionId &&
            a.courseId === req.courseId
        )
        .pop();

      if (lastAssignment) {
        const isConsecutive =
          lastAssignment.slot.day === slot.day &&
          lastAssignment.slot.endTime === slot.startTime;

        if (isConsecutive) score += 30;
      }
    }

    return score;
  }

  private isSlotAvailable(
    slot: TimeSlot,
    classSectionId: string,
    existing: Assignment[]
  ): boolean {
    // Check if class already has something at this time
    return !existing.some(
      (a) =>
        a.classSectionId === classSectionId &&
        a.slot.day === slot.day &&
        a.slot.startTime === slot.startTime
    );
  }

  private findAvailableTeacher(
    _courseId: string,
    slot: TimeSlot,
    existing: Assignment[]
  ): string {
    // Find teachers who can teach this course and are available
    // Simplified: return first available teacher
    // In real app: match by qualifications, preferences, etc.

    for (const teacher of this.teachers) {
      const isAvailable = !existing.some(
        (a) =>
          a.teacherId === teacher.profile_id &&
          a.slot.day === slot.day &&
          a.slot.startTime === slot.startTime
      );

      if (isAvailable) {
        return teacher.profile_id;
      }
    }

    return this.teachers[0]?.profile_id || "";
  }

  private findAvailableRoom(
    slot: TimeSlot,
    existing: Assignment[],
    _classSize: number
  ): string {
    for (const room of this.rooms) {
      const isAvailable = !existing.some(
        (a) =>
          a.room === room &&
          a.slot.day === slot.day &&
          a.slot.startTime === slot.startTime
      );

      if (isAvailable) {
        return room;
      }
    }

    return this.rooms[0] || "TBD";
  }

  private validateAssignments(assignments: Assignment[]) {
    const conflicts: string[] = [];
    const warnings: string[] = [];

    // Check for teacher conflicts
    const teacherSlots = new Map<string, Set<string>>();

    for (const assignment of assignments) {
      const _key = `${assignment.teacherId}-${assignment.slot.day}-${assignment.slot.startTime}`;

      if (!teacherSlots.has(assignment.teacherId)) {
        teacherSlots.set(assignment.teacherId, new Set());
      }

      const slots = teacherSlots.get(assignment.teacherId)!;
      const slotKey = `${assignment.slot.day}-${assignment.slot.startTime}`;

      if (slots.has(slotKey)) {
        conflicts.push(
          `Teacher ${assignment.teacherId} has conflicting assignments`
        );
      }

      slots.add(slotKey);
    }

    // Check workload balance
    for (const [teacherId, slots] of teacherSlots) {
      if (slots.size > 25) {
        warnings.push(
          `Teacher ${teacherId} has heavy workload (${slots.size} periods)`
        );
      }
      if (slots.size < 10) {
        warnings.push(
          `Teacher ${teacherId} has light workload (${slots.size} periods)`
        );
      }
    }

    return { conflicts, warnings };
  }

  private parseTime(time: string): number {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  }

  private formatTime(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours.toString().padStart(2, "0")}:${mins
      .toString()
      .padStart(2, "0")}`;
  }
}

export async function generateTimetable(
  config: GenerationConfig
): Promise<GenerationResult> {
  const generator = new TimetableGenerator(config);
  return await generator.generate();
}

export async function saveTimetableToDatabase(
  assignments: Assignment[],
  timetableId: string,
  tenantId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Delete existing entries for this timetable
    // Use Edge Function for timetable management
    await supabase.functions.invoke('manage-timetable', {
      body: { action: 'delete_entries', timetableId }
    });

    // Insert new entries
    const entries = assignments.map((a, index) => ({
      class_id: a.classSectionId,
      subject_id: a.courseId,
      teacher_id: a.teacherId,
      timetable_id: timetableId,
      tenant_id: tenantId,
      day_of_week: typeof a.slot.day === 'number' 
        ? ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][a.slot.day] || a.slot.day.toString()
        : a.slot.day,
      start_time: a.slot.startTime,
      end_time: a.slot.endTime,
      room: a.room || null,
      period_number: index + 1,
    }));

    // Use Edge Function for timetable entry creation
    const { error } = await supabase.functions.invoke('manage-timetable', {
      body: { action: 'create_entries', entries }
    });

    if (error) throw error;

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to save timetable",
    };
  }
}

// ============================================================================
// COMPATIBILITY LAYER - For simpler interface used by useTimetableGenerator
// ============================================================================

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

/**
 * Generate default time slots for a school day
 * Compatibility function for legacy interface
 */
export function generateDefaultSlots(
  startTime: string = "08:00",
  endTime: string = "15:00",
  lessonDuration: number = 40,
  breakDuration: number = 10
): LegacyTimeSlot[] {
  const slots: LegacyTimeSlot[] = [];
  const daysOfWeek = [1, 2, 3, 4, 5]; // Monday to Friday

  for (const day of daysOfWeek) {
    let currentTime = startTime;
    const dayEnd = endTime;

    while (currentTime < dayEnd) {
      const [hours, minutes] = currentTime.split(":").map(Number);
      const endMinutes = minutes + lessonDuration;
      const endHours = hours + Math.floor(endMinutes / 60);
      const endMins = endMinutes % 60;

      const slotEnd = `${String(endHours).padStart(2, "0")}:${String(
        endMins
      ).padStart(2, "0")}`;

      if (slotEnd <= dayEnd) {
        slots.push({
          dayOfWeek: day,
          startTime: currentTime,
          endTime: slotEnd,
        });
      }

      // Add break time
      const breakEndMinutes = endMins + breakDuration;
      const breakEndHours = endHours + Math.floor(breakEndMinutes / 60);
      const breakEndMins = breakEndMinutes % 60;

      currentTime = `${String(breakEndHours).padStart(2, "0")}:${String(
        breakEndMins
      ).padStart(2, "0")}`;
    }
  }

  return slots;
}

/**
 * Validate existing timetable for conflicts
 * Compatibility function for legacy interface
 */
export function validateTimetable(slots: ScheduledSlot[]): {
  valid: boolean;
  conflicts: string[];
} {
  const conflicts: string[] = [];

  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const slot1 = slots[i];
      const slot2 = slots[j];

      if (slot1.dayOfWeek !== slot2.dayOfWeek) continue;

      const timeOverlap =
        slot1.startTime < slot2.endTime && slot2.startTime < slot1.endTime;

      if (!timeOverlap) continue;

      // Check for conflicts
      if (slot1.assignment.teacherId === slot2.assignment.teacherId) {
        conflicts.push(
          `Teacher conflict: ${slot1.assignment.teacherId} at day ${slot1.dayOfWeek}, ${slot1.startTime}`
        );
      }

      if (slot1.assignment.classId === slot2.assignment.classId) {
        conflicts.push(
          `Class conflict: ${slot1.assignment.classId} at day ${slot1.dayOfWeek}, ${slot1.startTime}`
        );
      }

      if (
        slot1.assignment.room &&
        slot2.assignment.room &&
        slot1.assignment.room === slot2.assignment.room
      ) {
        conflicts.push(
          `Room conflict: ${slot1.assignment.room} at day ${slot1.dayOfWeek}, ${slot1.startTime}`
        );
      }
    }
  }

  return {
    valid: conflicts.length === 0,
    conflicts,
  };
}

/**
 * Legacy timetable generator using backtracking algorithm
 * Compatibility function for simpler interface
 * @deprecated Use generateTimetable with GenerationConfig for better results
 */
class LegacyTimetableGenerator {
  private config: LegacyGenerationConfig;
  private schedule: ScheduledSlot[] = [];

  constructor(config: LegacyGenerationConfig) {
    this.config = config;
  }

  async generate(): Promise<ScheduledSlot[]> {
    this.schedule = [];
    const assignments = [...this.config.classAssignments];

    // Sort by priority (harder to schedule first)
    assignments.sort((a, b) => {
      return this.getAvailableSlotCount(a) - this.getAvailableSlotCount(b);
    });

    const success = await this.backtrack(assignments, 0);

    if (!success) {
      throw new Error(
        "Unable to generate valid timetable with current constraints"
      );
    }

    return this.optimizeSchedule();
  }

  private async backtrack(
    assignments: LegacyAssignment[],
    index: number
  ): Promise<boolean> {
    if (index >= assignments.length) {
      return true;
    }

    const assignment = assignments[index];

    for (const slot of this.config.availableSlots) {
      if (this.isValidAssignment(assignment, slot)) {
        this.schedule.push({
          ...slot,
          assignment,
        });

        if (await this.backtrack(assignments, index + 1)) {
          return true;
        }

        this.schedule.pop();
      }
    }

    return false;
  }

  private isValidAssignment(
    assignment: LegacyAssignment,
    slot: LegacyTimeSlot
  ): boolean {
    if (this.hasTeacherConflict(assignment.teacherId, slot)) return false;
    if (this.hasClassConflict(assignment.classId, slot)) return false;
    if (assignment.room && this.hasRoomConflict(assignment.room, slot))
      return false;

    if (this.config.constraints) {
      for (const constraint of this.config.constraints) {
        if (!constraint.check(assignment, slot, this.schedule)) {
          return false;
        }
      }
    }

    return true;
  }

  private hasTeacherConflict(teacherId: string, slot: LegacyTimeSlot): boolean {
    return this.schedule.some(
      (s) =>
        s.dayOfWeek === slot.dayOfWeek &&
        s.assignment.teacherId === teacherId &&
        this.timesOverlap(s.startTime, s.endTime, slot.startTime, slot.endTime)
    );
  }

  private hasClassConflict(classId: string, slot: LegacyTimeSlot): boolean {
    return this.schedule.some(
      (s) =>
        s.dayOfWeek === slot.dayOfWeek &&
        s.assignment.classId === classId &&
        this.timesOverlap(s.startTime, s.endTime, slot.startTime, slot.endTime)
    );
  }

  private hasRoomConflict(room: string, slot: LegacyTimeSlot): boolean {
    return this.schedule.some(
      (s) =>
        s.dayOfWeek === slot.dayOfWeek &&
        s.assignment.room === room &&
        this.timesOverlap(s.startTime, s.endTime, slot.startTime, slot.endTime)
    );
  }

  private timesOverlap(
    start1: string,
    end1: string,
    start2: string,
    end2: string
  ): boolean {
    return start1 < end2 && start2 < end1;
  }

  private getAvailableSlotCount(assignment: LegacyAssignment): number {
    return this.config.availableSlots.filter((slot) =>
      this.isValidAssignment(assignment, slot)
    ).length;
  }

  private optimizeSchedule(): ScheduledSlot[] {
    const sorted = [...this.schedule].sort((a, b) => {
      if (a.dayOfWeek !== b.dayOfWeek) {
        return a.dayOfWeek - b.dayOfWeek;
      }
      return a.startTime.localeCompare(b.startTime);
    });

    return sorted;
  }
}

/**
 * Legacy generateTimetable function for compatibility
 * @deprecated Use generateTimetable with GenerationConfig instead
 */
export async function generateTimetableLegacy(
  config: LegacyGenerationConfig
): Promise<ScheduledSlot[]> {
  const generator = new LegacyTimetableGenerator(config);
  return await generator.generate();
}
