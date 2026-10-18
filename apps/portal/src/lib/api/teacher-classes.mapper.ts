/**
 * GET /teacher/classes returns raw `timetable_entries` rows — one per
 * (class_section, subject) pair — not the class-shaped object the My Classes
 * page reads.
 *
 * The page maps `classData.courses.map(...)` (MyClasses.tsx), reads
 * `classData.name` and `classData.studentCount`, and filters on
 * `c.name.toLowerCase()`. None of those keys is on the wire, so any teacher
 * with at least one timetable entry hit `undefined.map` and the route threw;
 * the only reason it ever rendered was the empty-array early return.
 *
 * The correct mapping already existed one file away
 * (`fetchTeacherClassesFromTimetable`) — this client simply skipped it.
 */

/** The row shape GET /teacher/classes actually sends. */
export interface TeacherTimetableRow {
  class_section_id?: string | null;
  subject_id?: string | null;
  class_sections?: {
    id: string;
    name: string;
    grade_levels?: { name?: string | null } | null;
  } | null;
  subjects?: { id: string; name: string; code?: string | null } | null;
}

export interface MappedTeacherClass {
  id: string;
  name: string;
  gradeLevel?: string;
  program?: string;
  courses: Array<{ id: string; name: string; code: string }>;
  studentCount: number;
}

/**
 * Group the timetable rows by class section, collecting each section's
 * distinct subjects as its `courses`.
 *
 * `studentCount` is seeded to 0 and filled from POST
 * /teacher/classes/student-count, which is authoritative and IDOR-gated
 * server-side; a count the client cannot obtain stays 0 rather than being
 * guessed from the row count.
 */
export function mapTeacherTimetableRows(
  rows: readonly TeacherTimetableRow[] | null | undefined,
  studentCounts: Readonly<Record<string, number>> = {},
): MappedTeacherClass[] {
  const bySection = new Map<string, MappedTeacherClass>();
  const seenCourse = new Set<string>();

  for (const row of rows ?? []) {
    const section = row?.class_sections;
    const sectionId = section?.id ?? row?.class_section_id ?? null;
    if (!sectionId) continue;

    let entry = bySection.get(sectionId);
    if (!entry) {
      entry = {
        id: sectionId,
        name: section?.name ?? sectionId,
        gradeLevel: section?.grade_levels?.name ?? undefined,
        program: section?.grade_levels?.name ?? undefined,
        courses: [],
        studentCount: studentCounts[sectionId] ?? 0,
      };
      bySection.set(sectionId, entry);
    }

    const subject = row?.subjects;
    const subjectId = subject?.id ?? row?.subject_id ?? null;
    if (!subjectId) continue;
    const key = `${sectionId}:${subjectId}`;
    if (seenCourse.has(key)) continue;
    seenCourse.add(key);
    entry.courses.push({
      id: subjectId,
      name: subject?.name ?? subjectId,
      code: subject?.code ?? '',
    });
  }

  return [...bySection.values()];
}
