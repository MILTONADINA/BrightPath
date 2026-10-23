import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UserRole } from '../auth/roles.decorator';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import {
  roleRowsAuthorizingCapabilities,
  scopeCoversOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { CreateGuardianDto } from './dto/create-guardian.dto';
import { UpdateGuardianDto } from './dto/update-guardian.dto';
import {
  GUARDIAN_DETAIL_SELECT,
  STUDENT_GUARDIANS_SELECT,
} from './guardians.selects';

/** Page size of the current-year enrolments read for the teaching relationship. */
const ENROLLMENT_PAGE = 20;

export function guardianCreateData(
  dto: CreateGuardianDto,
  tenantId: string,
): Prisma.guardiansUncheckedCreateInput {
  return {
    tenant_id: tenantId,
    first_name: dto.first_name,
    last_name: dto.last_name,
    phone_primary: dto.phone_primary,
    title: dto.title,
    phone_secondary: dto.phone_secondary,
    email: dto.email,
    address: dto.address,
    city: dto.city,
    postal_code: dto.postal_code,
    occupation: dto.occupation,
    employer: dto.employer,
    work_phone: dto.work_phone,
    national_id: dto.national_id,
    photo_url: dto.photo_url,
    preferred_language: dto.preferred_language,
    preferred_contact_method: dto.preferred_contact_method,
    sms_opt_in: dto.sms_opt_in,
    email_opt_in: dto.email_opt_in,
    updated_at: new Date(),
  };
}

export function guardianUpdateData(
  dto: UpdateGuardianDto,
): Prisma.guardiansUncheckedUpdateInput {
  const data: Prisma.guardiansUncheckedUpdateInput = { updated_at: new Date() };
  const allowed = [
    'first_name',
    'last_name',
    'phone_primary',
    'title',
    'phone_secondary',
    'email',
    'address',
    'city',
    'postal_code',
    'occupation',
    'employer',
    'work_phone',
    'national_id',
    'photo_url',
    'preferred_language',
    'preferred_contact_method',
    'sms_opt_in',
    'email_opt_in',
  ] as const;
  for (const key of allowed) {
    if (dto[key] !== undefined) data[key] = dto[key];
  }
  return data;
}

export function requireGuardianScope(
  scope: ActorOrganizationScope | undefined,
): ActorOrganizationScope {
  if (!scope) {
    throw new ForbiddenException('Guardian organization scope is required');
  }
  return scope;
}

function studentWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.studentsWhereInput {
  return {
    tenant_id: tenantId,
    deleted_at: null,
    ...(scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } }),
  };
}

export function guardianTargetStudentWhere(
  tenantId: string,
  scopeValue: ActorOrganizationScope | undefined,
): Prisma.studentsWhereInput {
  return studentWhere(tenantId, requireGuardianScope(scopeValue));
}

function guardianLinkWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.student_guardiansWhereInput {
  return {
    tenant_id: tenantId,
    students: studentWhere(tenantId, scope),
  };
}

export function guardianReadWhere(
  tenantId: string,
  scopeValue: ActorOrganizationScope | undefined,
): Prisma.guardiansWhereInput {
  const scope = requireGuardianScope(scopeValue);
  return scope.tenantWide
    ? { tenant_id: tenantId }
    : {
        tenant_id: tenantId,
        student_guardians: { some: guardianLinkWhere(tenantId, scope) },
      };
}

export function guardianDetailSelect(
  tenantId: string,
  scopeValue: ActorOrganizationScope | undefined,
): Prisma.guardiansSelect {
  const scope = requireGuardianScope(scopeValue);
  return {
    ...GUARDIAN_DETAIL_SELECT,
    student_guardians: {
      ...STUDENT_GUARDIANS_SELECT,
      where: guardianLinkWhere(tenantId, scope),
    },
  };
}

export function guardianStudentLinkWhere(
  tenantId: string,
  scopeValue: ActorOrganizationScope | undefined,
): Prisma.student_guardiansWhereInput {
  return guardianLinkWhere(tenantId, requireGuardianScope(scopeValue));
}

function scopeFor(
  rows: readonly ActorRoleRow[],
  capabilities: readonly string[],
): ActorOrganizationScope | null {
  const accepted = roleRowsAuthorizingCapabilities(rows, capabilities);
  return accepted.length ? scopeFromRoleRows(accepted) : null;
}

function covers(
  rows: readonly ActorRoleRow[],
  capabilities: readonly string[],
  organizationId: string,
): boolean {
  const scope = scopeFor(rows, capabilities);
  return scope ? scopeCoversOrganization(scope, organizationId) : false;
}

function studentNotFound(): never {
  throw new NotFoundException('Student not found');
}

/**
 * Generic guardian-by-student reads admit leaders, exact parents and teachers
 * with a live teaching relationship. A flat staff row is never sufficient.
 */
export async function assertGuardianStudentReadAccess(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  roleRows: readonly ActorRoleRow[],
  studentId: string,
): Promise<void> {
  if (!tenantId || !actorUserId || roleRows.length === 0) studentNotFound();
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  if (!student) studentNotFound();
  const organizationId = student.organization_id;

  if (covers(roleRows, [UserRole.ADMIN, UserRole.PRINCIPAL], organizationId)) {
    return;
  }

  if (covers(roleRows, [UserRole.PARENT], organizationId)) {
    const exactParent = await prisma.guardians.findFirst({
      where: {
        tenant_id: tenantId,
        user_id: actorUserId,
        student_guardians: {
          some: { tenant_id: tenantId, student_id: studentId },
        },
      },
      select: { id: true },
    });
    if (exactParent) return;
  }

  if (!covers(roleRows, [UserRole.TEACHER], organizationId)) {
    studentNotFound();
  }
  const teaches = await teacherTeachesStudent(
    prisma,
    tenantId,
    actorUserId,
    studentId,
    organizationId,
  );
  if (!teaches) studentNotFound();
}

/**
 * The ONE teaching-relationship check (ADR-006 relationship grant): the actor
 * is a live staff member of the student's school and is the class teacher of,
 * or holds a timetable assignment in, the section the student is enrolled in
 * for the CURRENT academic year. Student reads by teachers reuse this; do not
 * write a second copy.
 */
export async function teacherTeachesStudent(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  studentId: string,
  organizationId: string,
): Promise<boolean> {
  const teacher = await prisma.staff.findFirst({
    where: {
      user_id: actorUserId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!teacher) return false;
  // A student may sit in several sections of the current year (e.g. a core
  // section plus an elective): teaching ANY of them is a teaching relationship.
  // Read in bounded pages until exhausted: a single capped read would fail
  // closed for a teacher who teaches only a section beyond the cap.
  for (let skip = 0; ; skip += ENROLLMENT_PAGE) {
    const page = await prisma.student_enrollments.findMany({
      where: {
        tenant_id: tenantId,
        student_id: studentId,
        deleted_at: null,
        status: { in: ENROLLED_STATUSES },
        academic_years: { is: { tenant_id: tenantId, is_current: true } },
      },
      select: {
        class_section_id: true,
        class_sections: { select: { class_teacher_id: true } },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
      skip,
      take: ENROLLMENT_PAGE,
    });
    for (const enrollment of page) {
      const holds = await teacherHoldsSection(
        prisma,
        tenantId,
        teacher.id,
        {
          id: enrollment.class_section_id,
          class_teacher_id: enrollment.class_sections?.class_teacher_id ?? null,
        },
        organizationId,
      );
      if (holds) return true;
    }
    if (page.length < ENROLLMENT_PAGE) return false;
  }
}

/** Class teacher of the section, or an active timetable assignment in it. */
async function teacherHoldsSection(
  prisma: PrismaService,
  tenantId: string,
  teacherStaffId: string,
  section: { id: string; class_teacher_id: string | null },
  organizationId: string,
): Promise<boolean> {
  if (section.class_teacher_id === teacherStaffId) return true;
  const assignment = await prisma.timetable_entries.findFirst({
    where: {
      tenant_id: tenantId,
      class_section_id: section.id,
      teacher_id: teacherStaffId,
      timetables: {
        is: {
          tenant_id: tenantId,
          organization_id: organizationId,
          is_active: true,
          // A stale timetable of a closed year grants nothing (fail closed).
          academic_years: { is: { tenant_id: tenantId, is_current: true } },
        },
      },
    },
    select: { id: true },
  });
  return assignment !== null;
}

/**
 * The same teaching relationship, asked of a class SECTION (roster reads): the
 * actor is a live staff member of the school and is the section's class
 * teacher or holds a timetable assignment in it, and the section belongs to the
 * CURRENT academic year. Like `teacherTeachesStudent` this fails closed: a
 * section of a past year (or of no year) - whose roster holds withdrawn and
 * completed enrollments - grants a teacher nothing.
 */
export async function teacherTeachesSection(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  sectionId: string,
  organizationId: string,
): Promise<boolean> {
  const teacher = await prisma.staff.findFirst({
    where: {
      user_id: actorUserId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!teacher) return false;
  const section = await prisma.class_sections.findFirst({
    where: {
      id: sectionId,
      tenant_id: tenantId,
      classes: {
        is: { tenant_id: tenantId, organization_id: organizationId },
      },
      academic_years: { is: { tenant_id: tenantId, is_current: true } },
    },
    select: { id: true, class_teacher_id: true },
  });
  if (!section) return false;
  return teacherHoldsSection(
    prisma,
    tenantId,
    teacher.id,
    section,
    organizationId,
  );
}

/** Common guardian fields affect every linked school, so mutations need all. */
export async function assertGuardianMutationScope(
  prisma: PrismaService,
  guardianId: string,
  tenantId: string,
  scopeValue: ActorOrganizationScope | undefined,
): Promise<void> {
  const scope = requireGuardianScope(scopeValue);
  const guardian = await prisma.guardians.findFirst({
    where: { id: guardianId, tenant_id: tenantId },
    select: {
      id: true,
      student_guardians: {
        where: {
          tenant_id: tenantId,
          students: { tenant_id: tenantId },
        },
        select: { students: { select: { organization_id: true } } },
      },
    },
  });
  if (!guardian) {
    throw new NotFoundException(`Guardian with ID ${guardianId} not found`);
  }
  const organizations = new Set(
    (guardian.student_guardians ?? []).map(
      (link) => link.students.organization_id,
    ),
  );
  if (
    !scope.tenantWide &&
    (organizations.size === 0 ||
      [...organizations].some(
        (organizationId) => !scope.organizationIds.includes(organizationId),
      ))
  ) {
    throw new NotFoundException(`Guardian with ID ${guardianId} not found`);
  }
}
