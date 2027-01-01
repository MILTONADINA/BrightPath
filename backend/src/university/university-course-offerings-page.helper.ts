import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  OFFERING_UNIVERSITY_COURSE,
  offeringCourse,
} from '../common/offering-course.helper';

export interface CourseOfferingPageQuery {
  academicYearId?: string;
  semester?: number;
  search?: string;
  page?: number;
  limit?: number;
}

interface OfferingSummaryRow {
  total_offerings: bigint | number;
  total_credits: bigint | number;
  total_enrolled: bigint | number;
  total_capacity: bigint | number;
}

const asNumber = (value: bigint | number | null | undefined) =>
  typeof value === 'bigint' ? Number(value) : Number(value ?? 0);

function normalizePage(query: CourseOfferingPageQuery) {
  return {
    page: query.page ?? 1,
    limit: Math.min(query.limit ?? 25, 100),
  };
}

export function emptyCourseOfferingPage(query: CourseOfferingPageQuery) {
  const { page, limit } = normalizePage(query);
  return {
    data: [],
    meta: { total: 0, page, limit, hasMore: false },
    summary: {
      totalOfferings: 0,
      totalCredits: 0,
      totalEnrolled: 0,
      totalCapacity: 0,
    },
  };
}

const courseOf = (row: Parameters<typeof offeringCourse>[0]) => {
  const course = offeringCourse(row);
  return {
    id: course.id,
    code: course.course_code,
    name: course.course_name,
    credit_hours: course.credit_hours,
  };
};

const containing = (search: string) => ({
  contains: search,
  mode: Prisma.QueryMode.insensitive,
});

/** Stable, tenant-safe page plus complete period aggregates for course offerings. */
export async function listCourseOfferingsPage(
  prisma: PrismaService,
  tenantId: string,
  query: CourseOfferingPageQuery,
) {
  const { page, limit } = normalizePage(query);
  const search = query.search?.trim();
  const where: Prisma.course_offeringsWhereInput = {
    tenant_id: tenantId,
    ...(query.academicYearId ? { academic_year_id: query.academicYearId } : {}),
    ...(query.semester !== undefined ? { semester: query.semester } : {}),
    AND: [
      {
        OR: [
          { courses: { is: { tenant_id: tenantId } } },
          { university_courses: { is: { tenant_id: tenantId } } },
        ],
      },
      {
        OR: [{ lecturer_id: null }, { staff: { is: { tenant_id: tenantId } } }],
      },
      ...(search
        ? [
            {
              OR: [
                { courses: { is: { course_code: containing(search) } } },
                { courses: { is: { course_name: containing(search) } } },
                { university_courses: { is: { code: containing(search) } } },
                { university_courses: { is: { name: containing(search) } } },
              ],
            },
          ]
        : []),
    ],
  };

  const periodClauses: Prisma.Sql[] = [
    Prisma.sql`o.tenant_id = ${tenantId}::uuid`,
    Prisma.sql`(c.id IS NOT NULL OR u.id IS NOT NULL)`,
    Prisma.sql`(o.lecturer_id IS NULL OR s.id IS NOT NULL)`,
  ];
  if (query.academicYearId) {
    periodClauses.push(
      Prisma.sql`o.academic_year_id = ${query.academicYearId}::uuid`,
    );
  }
  if (query.semester !== undefined) {
    periodClauses.push(Prisma.sql`o.semester = ${query.semester}`);
  }

  const [rows, total, summaryRows] = await Promise.all([
    prisma.course_offerings.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        academic_year_id: true,
        semester: true,
        max_enrollment: true,
        current_enrollment: true,
        venue: true,
        schedule_details: true,
        is_active: true,
        courses: {
          select: {
            id: true,
            course_code: true,
            course_name: true,
            credit_hours: true,
          },
        },
        university_courses: OFFERING_UNIVERSITY_COURSE,
        staff: {
          select: {
            id: true,
            users: { select: { first_name: true, last_name: true } },
          },
        },
      },
    }),
    prisma.course_offerings.count({ where }),
    prisma.$queryRaw<OfferingSummaryRow[]>(Prisma.sql`
      SELECT
        COUNT(*)::int AS total_offerings,
        COALESCE(SUM(COALESCE(c.credit_hours, u.credits)), 0)::int AS total_credits,
        COALESCE(SUM(o.current_enrollment), 0)::int AS total_enrolled,
        COALESCE(SUM(o.max_enrollment), 0)::int AS total_capacity
      FROM "public"."course_offerings" AS o
      LEFT JOIN "public"."courses" AS c
        ON c.id = o.course_id AND c.tenant_id = ${tenantId}::uuid
      LEFT JOIN "public"."university_courses" AS u
        ON u.id = o.university_course_id AND u.tenant_id = ${tenantId}::uuid
      LEFT JOIN "public"."staff" AS s
        ON s.id = o.lecturer_id AND s.tenant_id = ${tenantId}::uuid
      WHERE ${Prisma.join(periodClauses, ' AND ')}
    `),
  ]);

  const summary = summaryRows[0];
  return {
    data: rows.map((row) => ({
      id: row.id,
      academic_year_id: row.academic_year_id,
      semester: row.semester,
      max_enrollment: row.max_enrollment,
      current_enrollment: row.current_enrollment ?? 0,
      venue: row.venue,
      schedule_details: row.schedule_details,
      is_active: row.is_active,
      course: courseOf(row),
      lecturer: row.staff
        ? {
            id: row.staff.id,
            display_name:
              `${row.staff.users.first_name ?? ''} ${row.staff.users.last_name ?? ''}`.trim(),
          }
        : null,
    })),
    meta: { total, page, limit, hasMore: page * limit < total },
    summary: {
      totalOfferings: asNumber(summary?.total_offerings),
      totalCredits: asNumber(summary?.total_credits),
      totalEnrolled: asNumber(summary?.total_enrolled),
      totalCapacity: asNumber(summary?.total_capacity),
    },
  };
}
