import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { APP_ROLES } from '../auth/app-roles';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

const GUARDIAN_VERIFICATION_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.TEACHER,
  APP_ROLES.CLASS_TEACHER,
] as const;

/** Resolve the student and the SAME role row that authorizes its school. */
export async function authorizeGuardianVerificationStudent(
  prisma: PrismaService,
  userId: string,
  studentId: string,
) {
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
    GUARDIAN_VERIFICATION_ROLES,
  );
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { id: true, organization_id: true },
  });
  if (!student) throw new NotFoundException('Student not found');
  assertScopeCoversOrganization(scope, student.organization_id, 'that school');
  return { tenantId, organizationId: student.organization_id };
}
