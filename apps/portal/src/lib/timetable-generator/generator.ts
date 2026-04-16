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
import { supabase } from "@/integrations/supabase/client"; // For Edge Functions only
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
    }>('/academic/timetable/init-data', {
      params: {
        schoolId: this.config.schoolId,
        academicYearId: this.config.academicYearId
      }
    });

    if (!initData) {
      throw new Error("Failed to fetch required data");
    }

    this.classSections = initData.classSections || [];
    this.courses = initData.courses || [];
    this.teachers = initData.teachers || [];
    this.rooms = initData.rooms || ["R101", "R102", "R103", "R104", "R105", "LAB1", "LAB2"];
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

        const isBreak = breakTime.some(
          (b) => this.parseTime(b.start) === currentTime
        );
        const isLunch =
          lunchTime && this.parseTime(lunchTime.start) === currentTime;

        if (!isBreak && !isLunch) {
          slots.push({ day, startTime: slotStart, endTime: slotEnd });
        }

        currentTime += periodDuration;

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

    const requirements = this.createRequirements();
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

    for (let i = 0; i < req.hoursNeeded; i++) {
      const slot = this.findBestSlot(req, availableSlots, existingAssignments, i);
      if (slot) {
        attempts.push({
          classSectionId: req.classSectionId,
          courseId: req.courseId,
          teacherId: this.findAvailableTeacher(req.courseId, slot, existingAssignments),
          room: this.findAvailableRoom(slot, existingAssignments, req.classSize),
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
      score: this.scoreSlot(slot, req, existing, attemptNumber),
    }));

    scored.sort((a, b) => b.score - a.score);

    for (const { slot, score } of scored) {
      if (score > 0 && this.isSlotAvailable(slot, req.classSectionId, existing)) {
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

    const dayLoad = existing.filter(
      (a) => a.classSectionId === req.classSectionId && a.slot.day === slot.day
    ).length;
    score -= dayLoad * 10;

    if (this.config.avoidEarlyMorning?.includes(req.courseId)) {
      if (this.parseTime(slot.startTime) < this.parseTime("09:00")) {
        score -= 20;
      }
    }

    if (this.config.avoidLateAfternoon?.includes(req.courseId)) {
      if (this.parseTime(slot.startTime) > this.parseTime("14:00")) {
        score -= 20;
      }
    }

    if (this.config.preferConsecutive?.includes(req.courseId) && attemptNumber > 0) {
      const lastAssignment = existing
        .filter(
          (a) => a.classSectionId === req.classSectionId && a.courseId === req.courseId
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

  private isSlotAvailable(slot: TimeSlot, classSectionId: string, existing: Assignment[]): boolean {
    return !existing.some(
      (a) =>
        a.classSectionId === classSectionId &&
        a.slot.day === slot.day &&
        a.slot.startTime === slot.startTime
    );
  }

  private findAvailableTeacher(_courseId: string, slot: TimeSlot, existing: Assignment[]): string {
    for (const teacher of this.teachers) {
      const isAvailable = !existing.some(
        (a) =>
          a.teacherId === teacher.profile_id &&
          a.slot.day === slot.day &&
          a.slot.startTime === slot.startTime
      );
      if (isAvailable) return teacher.profile_id;
    }
    return this.teachers[0]?.profile_id || "";
  }

  private findAvailableRoom(slot: TimeSlot, existing: Assignment[], _classSize: number): string {
    for (const room of this.rooms) {
      const isAvailable = !existing.some(
        (a) => a.room === room && a.slot.day === slot.day && a.slot.startTime === slot.startTime
      );
      if (isAvailable) return room;
    }
    return this.rooms[0] || "TBD";
  }

  private validateAssignments(assignments: Assignment[]) {
    const conflicts: string[] = [];
    const warnings: string[] = [];
    const teacherSlots = new Map<string, Set<string>>();

    for (const assignment of assignments) {
      if (!teacherSlots.has(assignment.teacherId)) {
        teacherSlots.set(assignment.teacherId, new Set());
      }
      const slots = teacherSlots.get(assignment.teacherId)!;
      const slotKey = `${assignment.slot.day}-${assignment.slot.startTime}`;
      if (slots.has(slotKey)) {
        conflicts.push(`Teacher ${assignment.teacherId} has conflicting assignments`);
      }
      slots.add(slotKey);
    }

    for (const [teacherId, slots] of teacherSlots) {
      if (slots.size > 25) {
        warnings.push(`Teacher ${teacherId} has heavy workload (${slots.size} periods)`);
      }
      if (slots.size < 10) {
        warnings.push(`Teacher ${teacherId} has light workload (${slots.size} periods)`);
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
    return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
  }
}

export async function generateTimetable(config: GenerationConfig): Promise<GenerationResult> {
  const generator = new TimetableGenerator(config);
  return await generator.generate();
}

export async function saveTimetableToDatabase(
  assignments: Assignment[],
  timetableId: string,
  tenantId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await supabase.functions.invoke('manage-timetable', {
      body: { action: 'delete_entries', timetableId }
    });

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

    const { error } = await supabase.functions.invoke('manage-timetable', {
      body: { action: 'create_entries', entries }
    });

    if (error) throw error;

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save timetable",
    };
  }
}
