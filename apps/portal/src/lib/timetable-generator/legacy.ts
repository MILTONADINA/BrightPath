// ============================================================================
// COMPATIBILITY LAYER - For simpler interface used by useTimetableGenerator
// ============================================================================

import type {
  LegacyTimeSlot,
  LegacyAssignment,
  ScheduledSlot,
  LegacyGenerationConfig,
} from "./types";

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
    if (index >= assignments.length) return true;

    const assignment = assignments[index];

    for (const slot of this.config.availableSlots) {
      if (this.isValidAssignment(assignment, slot)) {
        this.schedule.push({ ...slot, assignment });

        if (await this.backtrack(assignments, index + 1)) return true;

        this.schedule.pop();
      }
    }

    return false;
  }

  private isValidAssignment(assignment: LegacyAssignment, slot: LegacyTimeSlot): boolean {
    if (this.hasTeacherConflict(assignment.teacherId, slot)) return false;
    if (this.hasClassConflict(assignment.classId, slot)) return false;
    if (assignment.room && this.hasRoomConflict(assignment.room, slot)) return false;

    if (this.config.constraints) {
      for (const constraint of this.config.constraints) {
        if (!constraint.check(assignment, slot, this.schedule)) return false;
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

  private timesOverlap(start1: string, end1: string, start2: string, end2: string): boolean {
    return start1 < end2 && start2 < end1;
  }

  private getAvailableSlotCount(assignment: LegacyAssignment): number {
    return this.config.availableSlots.filter((slot) =>
      this.isValidAssignment(assignment, slot)
    ).length;
  }

  private optimizeSchedule(): ScheduledSlot[] {
    const sorted = [...this.schedule].sort((a, b) => {
      if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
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
