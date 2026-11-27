import { backendApi } from './backendApi';
import { fetchAllNumberedRows } from './pagination';

export interface CourseOfferingListItem {
  id: string;
  academic_year_id: string;
  semester: number;
  max_enrollment: number | null;
  current_enrollment: number;
  venue: string | null;
  schedule_details: string | null;
  is_active: boolean;
  course: { id: string; code: string; name: string; credit_hours: number };
  lecturer: { id: string; display_name: string } | null;
  course_code: string;
  course_name: string;
  credit_hours: number;
  instructor_name?: string;
}

export interface CourseOfferingPage {
  data: CourseOfferingListItem[];
  meta: { total: number; page: number; limit: number; hasMore: boolean };
  summary: {
    totalOfferings: number;
    totalCredits: number;
    totalEnrolled: number;
    totalCapacity: number;
  };
}

export interface CourseOfferingPageParams {
  academicYearId?: string;
  semester?: number;
  search?: string;
  page?: number;
  limit?: number;
}

function normalizeCourseOffering(
  row: Omit<
    CourseOfferingListItem,
    'course_code' | 'course_name' | 'credit_hours' | 'instructor_name'
  >,
): CourseOfferingListItem {
  return {
    ...row,
    course_code: row.course.code,
    course_name: row.course.name,
    credit_hours: row.course.credit_hours,
    instructor_name: row.lecturer?.display_name || undefined,
  };
}

export async function fetchCourseOfferingPage(
  params: CourseOfferingPageParams = {},
): Promise<CourseOfferingPage> {
  const { data } = await backendApi.get<CourseOfferingPage>(
    '/university/course-offerings',
    {
      params: {
        academicYearId: params.academicYearId,
        semester: params.semester?.toString(),
        search: params.search || undefined,
        page: params.page ?? 1,
        limit: params.limit ?? 25,
      },
    },
  );
  return { ...data, data: data.data.map(normalizeCourseOffering) };
}

export async function fetchCourseOfferings(
  academicYearId?: string,
  semester?: number,
  search?: string,
): Promise<CourseOfferingListItem[]> {
  return fetchAllNumberedRows<CourseOfferingListItem>(
    async (page) => {
      const result = await fetchCourseOfferingPage({
        academicYearId,
        semester,
        search,
        page,
        limit: 100,
      });
      return { data: result.data, meta: result.meta };
    },
    { resource: 'Course offerings' },
  );
}
