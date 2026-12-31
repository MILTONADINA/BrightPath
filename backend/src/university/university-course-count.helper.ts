import type { Prisma } from '@prisma/client';

/**
 * Feature 88 FR-025: the one course count. Distinct published, not retired
 * courses, one per course whatever its versions or sections: a course row is
 * the published course, so drafts are never inside it.
 */
export interface CourseCountFilter {
  /** Null or absent: the whole institution. Empty: no school. */
  readonly schools?: readonly string[] | null;
  readonly departmentIds?: readonly string[];
}

export function publishedCourseWhere(
  tenantId: string,
  filter: CourseCountFilter = {},
): Prisma.university_coursesWhereInput {
  const { schools, departmentIds } = filter;
  return {
    tenant_id: tenantId,
    retired_at: null,
    ...(departmentIds && { department_id: { in: [...departmentIds] } }),
    ...(schools && {
      academic_departments: {
        faculties: { organization_id: { in: [...schools] } },
      },
    }),
  };
}

export function countPublishedCourses(
  client: Pick<Prisma.TransactionClient, 'university_courses'>,
  tenantId: string,
  filter?: CourseCountFilter,
): Promise<number> {
  return client.university_courses.count({
    where: publishedCourseWhere(tenantId, filter),
  });
}
