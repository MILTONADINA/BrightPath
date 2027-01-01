import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type university_course_versions } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { createHash } from 'node:crypto';
import type {
  CourseFieldsDto,
  CreateCourseCatalogueDraftDto,
} from './dto/university-course-catalogue.dto';
import { lockDepartmentSchool } from './university-structure-write.helper';

export interface CourseActor {
  readonly tenantId: string;
  readonly userId: string;
  /** The schools where the caller holds the duty of this route. */
  readonly schools: readonly string[];
}

export const conflict = (code: string, message: string) =>
  new ConflictException({ code, message });

export const notFound = (what: string) =>
  new NotFoundException(`${what} not found`);

export function courseFields(dto: CourseFieldsDto) {
  return {
    code: dto.code,
    name: dto.name.trim(),
    description: dto.description ?? null,
    credits: dto.credits,
    lecture_hours: dto.lecture_hours ?? 0,
    lab_hours: dto.lab_hours ?? 0,
    tutorial_hours: dto.tutorial_hours ?? 0,
  };
}

/** What a request id stands for: the course, its place and every field. */
export const intentDigest = (dto: CreateCourseCatalogueDraftDto): string =>
  createHash('sha256')
    .update(
      JSON.stringify([
        dto.course_id ?? null,
        dto.department_id ?? null,
        ...Object.values(courseFields(dto)),
      ]),
    )
    .digest('hex');

/** A version and its department must still belong to the same granted leaf. */
export function currentVersionScope({ tenantId, schools }: CourseActor) {
  return {
    tenant_id: tenantId,
    OR: schools.map((organization_id) => ({
      organization_id,
      academic_departments: {
        tenant_id: tenantId,
        faculties: { tenant_id: tenantId, organization_id },
      },
    })),
  };
}

export function draftView(row: university_course_versions, actorId: string) {
  return {
    id: row.id,
    course_id: row.course_id,
    department_id: row.department_id,
    version: row.version,
    state: row.state,
    revision: row.revision,
    code: row.code,
    name: row.name,
    description: row.description,
    credits: row.credits,
    lecture_hours: row.lecture_hours,
    lab_hours: row.lab_hours,
    tutorial_hours: row.tutorial_hours,
    written_by_me: row.editor_ids.includes(actorId),
    can_discard:
      row.state === 'draft' &&
      row.version === 1 &&
      row.editor_ids[0] === actorId,
  };
}

/** The department, only when it belongs to one of the caller's schools. */
export async function departmentSchool(
  tx: Prisma.TransactionClient,
  actor: CourseActor,
  departmentId: string,
): Promise<string> {
  await lockDepartmentSchool(tx, actor.tenantId, departmentId);
  const department = await tx.academic_departments.findFirst({
    where: {
      id: departmentId,
      tenant_id: actor.tenantId,
      faculties: {
        tenant_id: actor.tenantId,
        organization_id: { in: [...actor.schools] },
      },
    },
    select: { faculties: { select: { organization_id: true } } },
  });
  if (!department) throw notFound('Department');
  return department.faculties.organization_id;
}

/**
 * A draft stays with the school it was written for. When its department has
 * moved, it is neither edited nor published there.
 */
export async function assertDepartmentStill(
  tx: Prisma.TransactionClient,
  actor: CourseActor,
  draft: { department_id: string; organization_id: string },
): Promise<void> {
  const school = await lockDepartmentSchool(
    tx,
    actor.tenantId,
    draft.department_id,
  );
  if (school !== draft.organization_id)
    throw conflict(
      'COURSE_DEPARTMENT_MOVED',
      'The department has moved to another school',
    );
}

/** ILIKE treats these as wildcards; a course code is compared literally. */
const literal = (value: string) => value.replace(/[\\%_]/g, '\\$&');

/** One code per tenant and school among live courses and open drafts. */
export async function assertCodeFree(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
  code: string,
  courseId: string,
): Promise<void> {
  const same = { equals: literal(code), mode: 'insensitive' as const };
  const live = await tx.university_courses.findFirst({
    where: {
      tenant_id: tenantId,
      retired_at: null,
      code: same,
      id: { not: courseId },
      academic_departments: { faculties: { organization_id: organizationId } },
    },
    select: { id: true },
  });
  const draft = await tx.university_course_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      state: 'draft',
      code: same,
      course_id: { not: courseId },
    },
    select: { id: true },
  });
  if (live || draft) {
    throw conflict(
      'COURSE_CODE_IN_USE',
      'A live course or open draft of this school already has this code',
    );
  }
}

export async function courseAudit(
  tx: Prisma.TransactionClient,
  actor: CourseActor,
  action: string,
  organizationId: string,
  courseId: string,
  changes: Prisma.InputJsonValue,
): Promise<void> {
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.userId,
      action: `university.course.${action}`,
      resource_type: 'university_course',
      resource_id: courseId,
      school_id: organizationId,
      changes,
      status: 'success',
    },
  });
}

export const notTheirOwnDraft = () =>
  new ForbiddenException({
    code: 'COURSE_PUBLISHER_IS_DRAFTER',
    message: 'A person who wrote or edited a draft cannot publish it',
  });
