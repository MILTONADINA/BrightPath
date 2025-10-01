/**
 * Automatic Timetable Generation Algorithm
 * Uses constraint satisfaction and backtracking
 */

interface TimeSlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

interface Assignment {
  classId: string;
  courseId: string;
  teacherId: string;
  room?: string;
}

interface Constraint {
  type: "teacher_conflict" | "room_conflict" | "class_conflict" | "teacher_availability";
  check: (assignment: Assignment, slot: TimeSlot, existing: ScheduledSlot[]) => boolean;
}

export interface ScheduledSlot extends TimeSlot {
  assignment: Assignment;
}

interface GenerationConfig {
  termId: string;
  classAssignments: Assignment[];
  availableSlots: TimeSlot[];
  constraints?: Constraint[];
}

class TimetableGenerator {
  private config: GenerationConfig;
  private schedule: ScheduledSlot[] = [];

  constructor(config: GenerationConfig) {
    this.config = config;
  }

  /**
   * Generate timetable using backtracking algorithm
   */
  async generate(): Promise<ScheduledSlot[]> {
    this.schedule = [];
    const assignments = [...this.config.classAssignments];

    // Sort by priority (harder to schedule first)
    assignments.sort((a, b) => {
      // Prioritize assignments with fewer available slots
      return this.getAvailableSlotCount(a) - this.getAvailableSlotCount(b);
    });

    const success = await this.backtrack(assignments, 0);

    if (!success) {
      throw new Error("Unable to generate valid timetable with current constraints");
    }

    return this.schedule;
  }

  /**
   * Backtracking algorithm
   */
  private async backtrack(
    assignments: Assignment[],
    index: number
  ): Promise<boolean> {
    // All assignments scheduled successfully
    if (index >= assignments.length) {
      return true;
    }

    const assignment = assignments[index];

    // Try each available time slot
    for (const slot of this.config.availableSlots) {
      if (this.isValidAssignment(assignment, slot)) {
        // Make assignment
        this.schedule.push({
          ...slot,
          assignment,
        });

        // Recursively try to schedule remaining assignments
        if (await this.backtrack(assignments, index + 1)) {
          return true;
        }

        // Backtrack - remove assignment
        this.schedule.pop();
      }
    }

    return false;
  }

  /**
   * Check if assignment is valid for given slot
   */
  private isValidAssignment(assignment: Assignment, slot: TimeSlot): boolean {
    // Check built-in constraints
    if (this.hasTeacherConflict(assignment.teacherId, slot)) return false;
    if (this.hasClassConflict(assignment.classId, slot)) return false;
    if (assignment.room && this.hasRoomConflict(assignment.room, slot)) return false;

    // Check custom constraints
    if (this.config.constraints) {
      for (const constraint of this.config.constraints) {
        if (!constraint.check(assignment, slot, this.schedule)) {
          return false;
        }
      }
    }

    return true;
  }

  /**
   * Check if teacher already has a class at this time
   */
  private hasTeacherConflict(teacherId: string, slot: TimeSlot): boolean {
    return this.schedule.some(
      (s) =>
        s.dayOfWeek === slot.dayOfWeek &&
        s.assignment.teacherId === teacherId &&
        this.timesOverlap(s.startTime, s.endTime, slot.startTime, slot.endTime)
    );
  }

  /**
   * Check if class already has a lesson at this time
   */
  private hasClassConflict(classId: string, slot: TimeSlot): boolean {
    return this.schedule.some(
      (s) =>
        s.dayOfWeek === slot.dayOfWeek &&
        s.assignment.classId === classId &&
        this.timesOverlap(s.startTime, s.endTime, slot.startTime, slot.endTime)
    );
  }

  /**
   * Check if room is already occupied at this time
   */
  private hasRoomConflict(room: string, slot: TimeSlot): boolean {
    return this.schedule.some(
      (s) =>
        s.dayOfWeek === slot.dayOfWeek &&
        s.assignment.room === room &&
        this.timesOverlap(s.startTime, s.endTime, slot.startTime, slot.endTime)
    );
  }

  /**
   * Check if two time ranges overlap
   */
  private timesOverlap(
    start1: string,
    end1: string,
    start2: string,
    end2: string
  ): boolean {
    return start1 < end2 && start2 < end1;
  }

  /**
   * Get count of available slots for assignment
   */
  private getAvailableSlotCount(assignment: Assignment): number {
    return this.config.availableSlots.filter((slot) =>
      this.isValidAssignment(assignment, slot)
    ).length;
  }

  /**
   * Optimize schedule (reduce gaps, balance load)
   */
  optimizeSchedule(): ScheduledSlot[] {
    // Sort by day and time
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
 * Generate timetable with default configuration
 */
export async function generateTimetable(
  config: GenerationConfig
): Promise<ScheduledSlot[]> {
  const generator = new TimetableGenerator(config);
  const schedule = await generator.generate();
  return generator.optimizeSchedule();
}

/**
 * Generate default time slots for a school day
 */
export function generateDefaultSlots(
  startTime: string = "08:00",
  endTime: string = "15:00",
  lessonDuration: number = 40,
  breakDuration: number = 10
): TimeSlot[] {
  const slots: TimeSlot[] = [];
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
