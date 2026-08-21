import { backendApi } from './backendApi';
import {
  mapTeacherTimetableRows,
  type MappedTeacherClass,
  type TeacherTimetableRow,
} from './teacher-classes.mapper';

/**
 * GET /teacher/classes + POST /teacher/classes/student-count, mapped into the
 * shape the My Classes page reads.
 *
 * The endpoint returns raw `timetable_entries` rows — one per
 * (class_section, subject) — and this client used to return them unmapped,
 * typed as `TeacherClass[]`. The page then read `.courses.map(...)`, `.name`
 * and `.studentCount`, none of which is on the wire, so every teacher with at
 * least one timetable entry crashed the route.
 */
export async function fetchMappedTeacherClasses(): Promise<MappedTeacherClass[]> {
  const { data } = await backendApi.get<TeacherTimetableRow[]>('/teacher/classes');
  const rows = Array.isArray(data) ? data : [];
  const classIds = [
    ...new Set(
      rows
        .map((r) => r.class_sections?.id ?? r.class_section_id ?? null)
        .filter((id): id is string => !!id),
    ),
  ];

  // The count is authoritative and IDOR-gated server-side. A failure here must
  // not lose the class list, so the counts degrade to 0 rather than taking the
  // page down with them.
  let counts: Record<string, number> = {};
  if (classIds.length > 0) {
    try {
      const { data: countData } = await backendApi.post<Record<string, number>>(
        '/teacher/classes/student-count',
        { classIds },
      );
      counts = countData ?? {};
    } catch {
      counts = {};
    }
  }
  return mapTeacherTimetableRows(rows, counts);
}
