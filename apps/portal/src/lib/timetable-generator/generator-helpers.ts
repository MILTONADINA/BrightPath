import type {
  GenerationConfig,
  TimeSlot,
  Assignment,
  ClassSectionData,
  CourseData,
  TeacherData,
  RequirementData,
} from "./types";

export function parseTime(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

export function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
}

export function buildTimeSlots(config: GenerationConfig): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const {
    startTime,
    endTime,
    periodDuration,
    breakTime = [],
    lunchTime,
    daysOfWeek,
  } = config;

  for (const day of daysOfWeek) {
    let currentTime = parseTime(startTime);
    const endMinutes = parseTime(endTime);

    while (currentTime + periodDuration <= endMinutes) {
      const slotStart = formatTime(currentTime);
      const slotEnd = formatTime(currentTime + periodDuration);

      const isBreak = breakTime.some(
        (b) => parseTime(b.start) === currentTime
      );
      const isLunch =
        lunchTime && parseTime(lunchTime.start) === currentTime;

      if (!isBreak && !isLunch) {
        slots.push({ day, startTime: slotStart, endTime: slotEnd });
      }

      currentTime += periodDuration;

      if (isBreak) {
        const breakDuration =
          breakTime.find(
            (b) => parseTime(b.start) === currentTime - periodDuration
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

export function calculatePriority(course: CourseData): number {
  let priority = 50;
  if (course.code?.includes("LAB")) priority += 30;
  if (course.name?.toLowerCase().includes("practical")) priority += 20;
  return priority;
}

export function createRequirements(
  classSections: ClassSectionData[],
  courses: CourseData[],
  subjectHoursPerWeek: Record<string, number>
): RequirementData[] {
  const requirements: RequirementData[] = [];

  for (const classSection of classSections) {
    for (const course of courses) {
      if (course.program_id === classSection.program_id) {
        const hoursPerWeek = subjectHoursPerWeek[course.id] || 4;
        requirements.push({
          classSectionId: classSection.id,
          className: classSection.name,
          courseId: course.id,
          courseName: course.name,
          hoursNeeded: hoursPerWeek,
          priority: calculatePriority(course),
          classSize: classSection.enrollments?.[0]?.count || 0,
        });
      }
    }
  }

  return requirements;
}

export function scoreSlot(
  slot: TimeSlot,
  req: RequirementData,
  existing: Assignment[],
  attemptNumber: number,
  config: GenerationConfig
): number {
  let score = 100;

  const dayLoad = existing.filter(
    (a) => a.classSectionId === req.classSectionId && a.slot.day === slot.day
  ).length;
  score -= dayLoad * 10;

  if (config.avoidEarlyMorning?.includes(req.courseId)) {
    if (parseTime(slot.startTime) < parseTime("09:00")) {
      score -= 20;
    }
  }

  if (config.avoidLateAfternoon?.includes(req.courseId)) {
    if (parseTime(slot.startTime) > parseTime("14:00")) {
      score -= 20;
    }
  }

  if (config.preferConsecutive?.includes(req.courseId) && attemptNumber > 0) {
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

export function isSlotAvailable(
  slot: TimeSlot,
  classSectionId: string,
  existing: Assignment[]
): boolean {
  return !existing.some(
    (a) =>
      a.classSectionId === classSectionId &&
      a.slot.day === slot.day &&
      a.slot.startTime === slot.startTime
  );
}

export function findAvailableTeacher(
  teachers: TeacherData[],
  slot: TimeSlot,
  existing: Assignment[]
): string {
  for (const teacher of teachers) {
    const isAvailable = !existing.some(
      (a) =>
        a.teacherId === teacher.profile_id &&
        a.slot.day === slot.day &&
        a.slot.startTime === slot.startTime
    );
    if (isAvailable) return teacher.profile_id;
  }
  return teachers[0]?.profile_id || "";
}

export function findAvailableRoom(
  rooms: string[],
  slot: TimeSlot,
  existing: Assignment[]
): string | null {
  for (const room of rooms) {
    const isAvailable = !existing.some(
      (a) => a.room === room && a.slot.day === slot.day && a.slot.startTime === slot.startTime
    );
    if (isAvailable) return room;
  }
  // INV-TRUTH-005 — "TBD" is not a harmless display placeholder here: this
  // return value crosses the save boundary, so an unconfigured room stays null.
  return rooms[0] ?? null;
}

export function validateAssignments(assignments: Assignment[]) {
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
