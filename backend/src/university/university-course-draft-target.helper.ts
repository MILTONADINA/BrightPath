import type { Prisma } from '@prisma/client';
import type { CreateCourseCatalogueDraftDto } from './dto/university-course-catalogue.dto';
import {
  conflict,
  departmentSchool,
  notFound,
  type CourseActor,
} from './university-course-writer.helper';

/**
 * Where a new draft belongs. For an existing course the department is the
 * course's own, and a course that has no version row yet (a row written before
 * FR-025) is first recorded as published version 1, so publishing version 2
 * keeps it. The course row itself is not touched.
 */
export async function createDraftTarget(
  tx: Prisma.TransactionClient,
  actor: CourseActor,
  dto: CreateCourseCatalogueDraftDto,
  courseId: string,
): Promise<{ organizationId: string; departmentId: string; version: number }> {
  if (!dto.course_id) {
    if (!dto.department_id)
      throw conflict('COURSE_DEPARTMENT_REQUIRED', 'Choose a department');
    return {
      organizationId: await departmentSchool(tx, actor, dto.department_id),
      departmentId: dto.department_id,
      version: 1,
    };
  }
  const course = await tx.university_courses.findFirst({
    where: { id: courseId, tenant_id: actor.tenantId },
  });
  if (!course) throw notFound('Course');
  const organizationId = await departmentSchool(
    tx,
    actor,
    course.department_id,
  );
  if (course.retired_at)
    throw conflict('COURSE_RETIRED', 'A retired course takes no new version');
  if (dto.department_id && dto.department_id !== course.department_id)
    throw conflict('COURSE_DEPARTMENT_FIXED', 'A version keeps its department');
  const versions = await tx.university_course_versions.findFirst({
    where: { tenant_id: actor.tenantId, course_id: courseId },
    orderBy: { version: 'desc' },
    select: { version: true, state: true },
  });
  if (versions?.state === 'draft')
    throw conflict('COURSE_DRAFT_EXISTS', 'This course already has a draft');
  if (!versions) {
    await tx.university_course_versions.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        course_id: courseId,
        department_id: course.department_id,
        version: 1,
        state: 'published',
        code: course.code,
        name: course.name,
        description: course.description,
        credits: course.credits,
        lecture_hours: course.lecture_hours ?? 0,
        lab_hours: course.lab_hours ?? 0,
        tutorial_hours: course.tutorial_hours ?? 0,
      },
    });
  }
  return {
    organizationId,
    departmentId: course.department_id,
    version: (versions?.version ?? 1) + 1,
  };
}
