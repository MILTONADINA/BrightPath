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
import {
  teacherTeachesSection,
  teacherTeachesStudent,
} from './guardians-teacher-relationship.helper';
import { CreateGuardianDto } from './dto/create-guardian.dto';
import { UpdateGuardianDto } from './dto/update-guardian.dto';
import {
  GUARDIAN_DETAIL_SELECT,
  STUDENT_GUARDIANS_SELECT,
} from './guardians.selects';

export { teacherTeachesSection, teacherTeachesStudent };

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
