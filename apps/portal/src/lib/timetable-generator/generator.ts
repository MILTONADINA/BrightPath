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

import { backendApi } from "@/lib/api/backendApi";
import type {
  GenerationConfig,
  TimeSlot,
  Assignment,
  ClassSectionData,
  CourseData,
  TeacherData,
  RequirementData,
  GenerationResult,
} from "./types";
import {
  buildTimeSlots,
  createRequirements,
  scoreSlot,
  isSlotAvailable,
  findAvailableTeacher,
  findAvailableRoom,
  validateAssignments,
} from "./generator-helpers";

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
    const { data: initData } = await backendApi.get<{
      classSections: ClassSectionData[];
      courses: CourseData[];
      teachers: TeacherData[];
      rooms: string[];
      truncated?: boolean;
    }>('/academic/timetable/init-data', {
      params: {
        schoolId: this.config.schoolId,
        academicYearId: this.config.academicYearId
      }
    });

    if (!initData) {
      throw new Error("Failed to fetch required data");
    }
    // INV-TRUTH-004: a capped bootstrap is partial input. Generating from it
    // would silently leave sections, courses or teachers out of the timetable.
    if (initData.truncated === true) {
      throw new Error(
        "Timetable input is incomplete: a school has more than 1,000 sections, courses, teachers or rooms. Narrow the academic year before generating."
      );
    }

    this.classSections = initData.classSections || [];
    this.courses = initData.courses || [];
    this.teachers = initData.teachers || [];
    // INV-TRUTH-005 — missing room data must remain missing: synthetic room
    // names flow into Assignment.room and are persisted as if staff supplied them.
    this.rooms = initData.rooms ?? [];
  }

  generateTimeSlots(): TimeSlot[] {
    return buildTimeSlots(this.config);
  }

  async generate(): Promise<GenerationResult> {
    await this.initialize();

    const slots = this.generateTimeSlots();
    const assignments: Assignment[] = [];
    const conflicts: string[] = [];
    const warnings: string[] = [];

    const requirements = createRequirements(
      this.classSections,
      this.courses,
      this.config.subjectHoursPerWeek
    );
    requirements.sort(
      (a: RequirementData, b: RequirementData) => b.priority - a.priority
    );

    for (const req of requirements as RequirementData[]) {
      const assigned = this.assignRequirement(req, slots, assignments);
      if (!assigned) {
        conflicts.push(
          `Failed to assign ${req.courseName} to ${req.className} - no suitable slots found`
        );
      }
    }

    const validationResult = validateAssignments(assignments);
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

  private assignRequirement(
    req: RequirementData,
    availableSlots: TimeSlot[],
    existingAssignments: Assignment[]
  ): boolean {
    const attempts = [];

    for (let i = 0; i < req.hoursNeeded; i++) {
      const slot = this.findBestSlot(req, availableSlots, existingAssignments, i);
      if (slot) {
        attempts.push({
          classSectionId: req.classSectionId,
          courseId: req.courseId,
          teacherId: findAvailableTeacher(this.teachers, slot, existingAssignments),
          room: findAvailableRoom(this.rooms, slot, existingAssignments),
          slot,
        });
      }
    }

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
    const scored = slots.map((slot) => ({
      slot,
      score: scoreSlot(slot, req, existing, attemptNumber, this.config),
    }));

    scored.sort((a, b) => b.score - a.score);

    for (const { slot, score } of scored) {
      if (score > 0 && isSlotAvailable(slot, req.classSectionId, existing)) {
        return slot;
      }
    }

    return null;
  }
}

export async function generateTimetable(config: GenerationConfig): Promise<GenerationResult> {
  const generator = new TimetableGenerator(config);
  return await generator.generate();
}

export async function saveTimetableToDatabase(
  assignments: Assignment[],
  timetableId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const entries = assignments.map((a, index) => ({
      class_section_id: a.classSectionId,
      subject_id: a.courseId,
      teacher_id: a.teacherId,
      day_of_week: typeof a.slot.day === 'number'
        ? ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][a.slot.day] || a.slot.day.toString()
        : a.slot.day,
      start_time: a.slot.startTime,
      end_time: a.slot.endTime,
      room: a.room || null,
      period_number: index + 1,
    }));

    await backendApi.put(`/timetables/${timetableId}/entries`, { entries }, {
      headers: { 'idempotency-key': `timetable-replace:${timetableId}:${crypto.randomUUID()}` },
    });

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save timetable",
    };
  }
}
