import { ConflictException } from '@nestjs/common';
import { schoolSemester } from '../university/school-semester.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * STRUCT-TERM-001/002: which term a course enrolment is filed under. A legacy
 * school-linked semester wins; otherwise the learner school's academic-period version
 * (feature 88's record) is bound, and only while it is the version in force.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The period version with this id in the learner's own school, if any. */
async function schoolPeriod(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  termId: string,
) {
  if (!UUID.test(termId)) return null;
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  if (!student?.organization_id) return null;
  const scope = {
    tenant_id: tenantId,
    organization_id: student.organization_id,
  };
  const version = await prisma.tertiary_academic_period_versions.findFirst({
    where: { ...scope, id: termId },
    select: { id: true, period_key: true, timezone: true },
  });
  return version ? { ...version, scope } : null;
}

/** The calendar day it is now in `timezone`, as a `@db.Date` value. */
function today(timezone: string): Date {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(
    new Date(),
  );
  return new Date(`${day}T00:00:00.000Z`);
}

async function inForceVersionId(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  termId: string,
): Promise<string | null> {
  const named = await schoolPeriod(prisma, tenantId, studentId, termId);
  if (!named) return null;
  const governing = await prisma.tertiary_academic_period_versions.findFirst({
    where: {
      ...named.scope,
      period_key: named.period_key,
      effective_from: { lte: today(named.timezone) },
    },
    orderBy: { effective_from: 'desc' },
    select: { id: true },
  });
  return governing?.id === named.id ? named.id : null;
}

async function linkedTerm(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  termId: string,
) {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  return schoolSemester(prisma, tenantId, student?.organization_id, termId);
}

/** The term columns for a new enrolment of `courseId`. */
export async function termBinding(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  courseId: string,
  termId: string | undefined,
): Promise<{
  semester_id: string | null;
  academic_period_version_id?: string | null;
}> {
  if (!termId) return { semester_id: null };
  const semester = await prisma.semesters.findFirst({
    where: { id: termId, tenant_id: tenantId },
    select: { id: true },
  });
  if (semester && (await linkedTerm(prisma, tenantId, studentId, termId)))
    return { semester_id: termId };
  const versionId = await inForceVersionId(prisma, tenantId, studentId, termId);
  if (!versionId) return { semester_id: null };
  // The one-active-row-per-course index does not tell period versions apart,
  // and an existing row is never moved to another version.
  const unfiled = {
    tenant_id: tenantId,
    student_id: studentId,
    course_id: courseId,
    semester_id: null,
  };
  const active = await prisma.student_course_enrollments.findFirst({
    where: { ...unfiled, status: { in: ENROLLED_STATUSES } },
    select: { academic_period_version_id: true },
  });
  // An enrolment that already exists without a binding stays the answer, as
  // before: filing it under a period would be a reconciliation decision.
  const existingUnbound = active
    ? !active.academic_period_version_id
    : await prisma.student_course_enrollments.findFirst({
        where: { ...unfiled, academic_period_version_id: null },
        select: { id: true },
      });
  if (existingUnbound) {
    return { semester_id: null, academic_period_version_id: null };
  }
  if (active && active.academic_period_version_id !== versionId) {
    throw new ConflictException({
      code: 'ENROLMENT_ALREADY_ACTIVE',
      message:
        'The learner already has an active enrolment in this course under another term',
    });
  }
  return { semester_id: null, academic_period_version_id: versionId };
}

/** The list predicate for one term id: a period version or a semester. */
export async function termFilter(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  termId: string | undefined,
) {
  if (!termId) return {};
  const version = await schoolPeriod(prisma, tenantId, studentId, termId);
  if (version) return { academic_period_version_id: termId };
  return UUID.test(termId) &&
    (await linkedTerm(prisma, tenantId, studentId, termId))
    ? { semester_id: termId }
    : { id: { in: [] } };
}
