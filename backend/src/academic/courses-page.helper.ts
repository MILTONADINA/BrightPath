import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertProgramInActorScope,
  COURSE_READ_ROLES,
  resolveProgramCourseWhere,
} from './course-program-organization-scope.helper';

export interface CoursesPageQuery {
  programId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

/** Stable, bounded course page with authoritative completeness metadata. */
export async function listCoursesPage(
  prisma: PrismaService,
  userId: string,
  query: CoursesPageQuery,
) {
  // No caller id: refuse before the lookup (Prisma rejects an undefined key).
  const user = userId
    ? await prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      })
    : null;
  if (!user?.tenant_id) {
    throw new ForbiddenException(
      'User not found or not associated with a tenant',
    );
  }

  const page = query.page ?? 1;
  const limit = Math.min(query.limit ?? 100, 100);
  const programCourseWhere = await resolveProgramCourseWhere(
    prisma,
    user.tenant_id,
    userId,
    COURSE_READ_ROLES,
  );
  const where: Prisma.coursesWhereInput = { tenant_id: user.tenant_id };
  if (query.search?.trim()) {
    const search = query.search.trim();
    where.OR = [
      { course_code: { contains: search, mode: 'insensitive' } },
      { course_name: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (query.programId) {
    await assertProgramInActorScope(
      prisma,
      user.tenant_id,
      userId,
      query.programId,
      COURSE_READ_ROLES,
    );
    where.program_courses = {
      some: { program_id: query.programId, ...programCourseWhere },
    };
  }

  const [rows, total] = await Promise.all([
    prisma.courses.findMany({
      where,
      orderBy: [{ course_code: 'asc' }, { id: 'asc' }],
      include: {
        program_courses: {
          where: programCourseWhere,
          include: { programs: { select: { id: true, program_name: true } } },
        },
      },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.courses.count({ where }),
  ]);
  const data = rows.map((course) => ({
    ...course,
    programs: course.program_courses[0]
      ? {
          id: course.program_courses[0].programs.id,
          name: course.program_courses[0].programs.program_name,
        }
      : null,
  }));
  return { data, meta: { total, page, limit, hasMore: page * limit < total } };
}
