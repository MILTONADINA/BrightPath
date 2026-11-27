import { backendApi } from './backendApi';
import { fetchAllNumberedRows, type PageMeta } from './pagination';

export interface AttendanceCourseItem {
  id: string;
  name: string;
}

interface AttendanceCourseRow {
  id: string;
  course_name?: string | null;
  name?: string | null;
}

/** Complete bounded course selector for attendance session creation. */
export function fetchCoursesForAttendance(): Promise<AttendanceCourseItem[]> {
  return fetchAllNumberedRows<AttendanceCourseItem>(
    async (page) => {
      const response = await backendApi.get<
        AttendanceCourseRow[] | { data?: AttendanceCourseRow[]; meta?: PageMeta }
      >('/academic/courses', { params: { page, limit: 100 } });
      const body = response.data;
      const rows = Array.isArray(body) ? body : (body.data ?? []);
      const meta = Array.isArray(body)
        ? (response as typeof response & { meta?: PageMeta }).meta
        : body.meta;
      return {
        data: rows.map((course) => ({
          id: course.id,
          name: course.course_name ?? course.name ?? '',
        })),
        meta: meta ?? { hasMore: false },
      };
    },
    { resource: 'Attendance courses' }
  );
}
