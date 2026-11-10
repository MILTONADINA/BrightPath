import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import { readListSnapshot, scopeDigest } from '../common/list-snapshot.helper';
import {
  assertProgramInActorScope,
  COURSE_READ_ROLES,
  programCourseWhereForScope,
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
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id) {
    throw new ForbiddenException(
      'User not found or not associated with a tenant',
    );
  }

  const page = query.page ?? 1;
  const limit = Math.min(query.limit ?? 100, 100);
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    user.tenant_id,
    userId,
    COURSE_READ_ROLES,
  );
  const programCourseWhere = programCourseWhereForScope(user.tenant_id, scope);
  const where: Prisma.coursesWhereInput = { tenant_id: user.tenant_id };
  // US-52.1 / FR-001: the actor's school predicate is part of the courses
  // WHERE, so `skip`/`take` and `count` see only courses the actor may see.
  // Before this, only the nested include was scoped and `total` counted
  // courses in schools the actor cannot read.
  if (!scope.tenantWide) {
    where.program_courses = { some: programCourseWhere };
  }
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

  // US-52.1 / FR-002 / O-52-3: rows and the cohort count come from ONE
  // REPEATABLE READ snapshot, so the total is a SNAPSHOT, never a live count.
  const { value, as_of } = await readListSnapshot(prisma, async (tx) => {
    const [rows, count] = await Promise.all([
      tx.courses.findMany({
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
      tx.courses.count({ where }),
    ]);
    return { rows, count };
  });
  const { rows, count: total } = value;
  const data = rows.map((course) => ({
    ...course,
    programs: course.program_courses[0]
      ? {
          id: course.program_courses[0].programs.id,
          name: course.program_courses[0].programs.program_name,
        }
      : null,
  }));
  // US-52.1 / FR-002: `cohort_total` is the authoritative count of the whole
  // scoped set, taken in the same snapshot as the rows (`completeness:
  // 'SNAPSHOT'`, `as_of`, `scope_digest`). `page_count` is the size of THIS page
  // only. `total` is the same cohort count kept for compatibility until the
  // contract step.
  return {
    data,
    meta: {
      total,
      cohort_total: total,
      page,
      limit,
      hasMore: page * limit < total,
      page_count: data.length,
      completeness: 'SNAPSHOT' as const,
      as_of,
      scope_digest: scopeDigest({
        tenant_id: user.tenant_id,
        scope: scope.tenantWide ? 'TENANT' : [...scope.organizationIds].sort(),
        programId: query.programId ?? null,
        search: query.search?.trim() ?? null,
      }),
    },
  };
}
