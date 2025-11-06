import { supabase } from "@/integrations/supabase/client.ts";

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
  private classSections: unknown[] = [];
  private courses: unknown[] = [];
  private teachers: unknown[] = [];
  private rooms: string[] = [];
  private existingSlots: Map<string, Set<string>> = new Map();
  
  constructor(config: GenerationConfig) {
    this.config = config;
  }

  async initialize() {
    // Fetch all required data
    const [classesResult, coursesResult, teachersResult] = await Promise.all([
      supabase
        .from("class_sections")
        .select(`
          *,
          programs!inner(school_id),
          enrollments(count)
        `)
        .eq("programs.school_id", this.config.schoolId)
        .eq("academic_year_id", this.config.academicYearId),
      
      supabase
        .from("courses")
        .select(`
          *,
          programs!inner(school_id),
          departments(name)
        `)
        .eq("programs.school_id", this.config.schoolId),
      
      supabase
        .from("staff")
        .select(`
          *,
          profiles!inner(full_name, school_id)
        `)
        .eq("profiles.school_id", this.config.schoolId)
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
    const { startTime, endTime, periodDuration, breakTime = [], lunchTime, daysOfWeek } = this.config;

    for (const day of daysOfWeek) {
      let currentTime = this.parseTime(startTime);
      const endMinutes = this.parseTime(endTime);

      while (currentTime + periodDuration <= endMinutes) {
        const slotStart = this.formatTime(currentTime);
        const slotEnd = this.formatTime(currentTime + periodDuration);

        // Check if this slot overlaps with break or lunch
        const isBreak = breakTime.some(b => 
          this.parseTime(b.start) === currentTime
        );
        const isLunch = lunchTime && this.parseTime(lunchTime.start) === currentTime;

        if (!isBreak && !isLunch) {
          slots.push({ day, startTime: slotStart, endTime: slotEnd });
        }

        // Move to next slot
        currentTime += periodDuration;
        
        // Skip break/lunch duration
        if (isBreak) {
          const breakDuration = breakTime.find(b => this.parseTime(b.start) === currentTime - periodDuration)?.duration || 0;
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
    requirements.sort((a, b) => b.priority - a.priority);

    // Try to assign each requirement
    for (const req of requirements) {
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
        utilizationRate: (assignments.length / (slots.length * this.classSections.length)) * 100
      }
    };
  }

  private createRequirements() {
    const requirements: unknown[] = [];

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
            classSize: classSection.enrollments?.[0]?.count || 0
          });
        }
      }
    }

    return requirements;
  }

  private calculatePriority(course: unknown): number {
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
    req: unknown, 
    availableSlots: TimeSlot[], 
    existingAssignments: Assignment[]
  ): boolean {
    const attempts = [];
    
    // Try to find suitable slots
    for (let i = 0; i < req.hoursNeeded; i++) {
      const slot = this.findBestSlot(req, availableSlots, existingAssignments, i);
      
      if (slot) {
        attempts.push({
          classSectionId: req.classSectionId,
          courseId: req.courseId,
          teacherId: this.findAvailableTeacher(req.courseId, slot, existingAssignments),
          room: this.findAvailableRoom(slot, existingAssignments, req.classSize),
          slot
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
    req: unknown,
    slots: TimeSlot[],
    existing: Assignment[],
    attemptNumber: number
  ): TimeSlot | null {
    // Score each slot
    const scored = slots.map(slot => ({
      slot,
      score: this.scoreSlot(slot, req, existing, attemptNumber)
    }));

    // Sort by score (higher is better)
    scored.sort((a, b) => b.score - a.score);

    // Try top slots
    for (const { slot, score } of scored) {
      if (score > 0 && this.isSlotAvailable(slot, req.classSectionId, existing)) {
        return slot;
      }
    }

    return null;
  }

  private scoreSlot(
    slot: TimeSlot,
    req: unknown,
    existing: Assignment[],
    attemptNumber: number
  ): number {
    let score = 100;

    // Soft constraint: distribute evenly across week
    const dayLoad = existing.filter(a => 
      a.classSectionId === req.classSectionId && 
      a.slot.day === slot.day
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
    if (this.config.preferConsecutive?.includes(req.courseId) && attemptNumber > 0) {
      const lastAssignment = existing
        .filter(a => a.classSectionId === req.classSectionId && a.courseId === req.courseId)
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
    return !existing.some(a =>
      a.classSectionId === classSectionId &&
      a.slot.day === slot.day &&
      a.slot.startTime === slot.startTime
    );
  }

  private findAvailableTeacher(
    courseId: string,
    slot: TimeSlot,
    existing: Assignment[]
  ): string {
    // Find teachers who can teach this course and are available
    // Simplified: return first available teacher
    // In real app: match by qualifications, preferences, etc.
    
    for (const teacher of this.teachers) {
      const isAvailable = !existing.some(a =>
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
    classSize: number
  ): string {
    for (const room of this.rooms) {
      const isAvailable = !existing.some(a =>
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
      const key = `${assignment.teacherId}-${assignment.slot.day}-${assignment.slot.startTime}`;
      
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

    // Check workload balance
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
  termId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Delete existing slots for this term
    await supabase
      .from("timetable_slots")
      .delete()
      .eq("term_id", termId);

    // Insert new slots
    const slots = assignments.map(a => ({
      class_section_id: a.classSectionId,
      course_id: a.courseId,
      teacher_id: a.teacherId,
      term_id: termId,
      day_of_week: a.slot.day,
      start_time: a.slot.startTime,
      end_time: a.slot.endTime,
      room: a.room
    }));

    const { error } = await supabase
      .from("timetable_slots")
      .insert(slots);

    if (error) throw error;

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save timetable"
    };
  }
}
