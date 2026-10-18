import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { APP_ROLES } from '../auth/app-roles';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

export const ENROLLMENT_HISTORY_WRITE_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.REGISTRAR,
] as const;

export const ENROLLMENT_HISTORY_READ_ROLES = [
  ...ENROLLMENT_HISTORY_WRITE_ROLES,
  APP_ROLES.TEACHER,
  APP_ROLES.HOD,
] as const;

interface EnrollmentTargets {
  studentId?: string;
  classIds?: string[];
}

export interface EnrollmentHistoryAuthorization {
  tenantId: string;
  organizationId: string;
}

/**
 * Resolve the route-authorizing role rows and prove every selected academic
 * target belongs to a school covered by one of those SAME rows.
 */
export async function authorizeEnrollmentHistoryTargets(
  prisma: PrismaService,
  userId: string,
  capabilityRoles: readonly string[],
  targets: EnrollmentTargets,
): Promise<EnrollmentHistoryAuthorization> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new ForbiddenException('User does not have a tenant assigned');
  }
  const tenantId = profile.tenant_id;
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    capabilityRoles,
  );

  const targetOrganizations = new Set<string>();
  if (targets.studentId) {
    const student = await prisma.students.findFirst({
      where: {
        id: targets.studentId,
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Student not found');
    assertScopeCoversOrganization(
      scope,
      student.organization_id,
      'that school',
    );
    targetOrganizations.add(student.organization_id);
  }

  for (const classId of new Set(targets.classIds ?? [])) {
    const klass = await prisma.classes.findFirst({
      where: { id: classId, tenant_id: tenantId },
      select: { id: true, organization_id: true },
    });
    if (!klass) throw new NotFoundException('Class not found');
    assertScopeCoversOrganization(scope, klass.organization_id, 'that school');
    targetOrganizations.add(klass.organization_id);
  }
  if (targetOrganizations.size !== 1) {
    throw new ForbiddenException(
      'Enrollment history cannot cross school boundaries',
    );
  }
  return { tenantId, organizationId: [...targetOrganizations][0] };
}

/** Lock the authorized targets as the final transactional scope predicate. */
export async function lockEnrollmentHistoryTargets(
  tx: Prisma.TransactionClient,
  authorization: EnrollmentHistoryAuthorization,
  targets: EnrollmentTargets,
): Promise<void> {
  const { tenantId, organizationId } = authorization;
  if (targets.studentId) {
    const [student] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT s.id FROM public.students AS s
      WHERE s.id = ${targets.studentId}::uuid
        AND s.tenant_id = ${tenantId}::uuid
        AND s.organization_id = ${organizationId}::uuid
        AND s.deleted_at IS NULL
      FOR SHARE
    `);
    if (!student) throw new NotFoundException('Student not found');
  }
  for (const classId of new Set(targets.classIds ?? [])) {
    const [klass] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT c.id FROM public.classes AS c
      WHERE c.id = ${classId}::uuid
        AND c.tenant_id = ${tenantId}::uuid
        AND c.organization_id = ${organizationId}::uuid
      FOR SHARE
    `);
    if (!klass) throw new NotFoundException('Class not found');
  }
}
