import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

export const RESEARCH_PROJECT_READ_ROLES = [
  'admin',
  'principal',
  'hod',
  'teacher',
] as const;
export const RESEARCH_PROJECT_WRITE_ROLES = [
  'admin',
  'principal',
  'hod',
] as const;

export async function resolveResearchProjectTenant(
  prisma: Pick<PrismaService, 'profiles'>,
  userId: string,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new ForbiddenException(
      'User not found or not associated with a tenant',
    );
  }
  return profile.tenant_id;
}

export async function resolveResearchProjectScope(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly string[],
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    userId,
    roles,
  );
}

export function researchProjectScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.research_projectsWhereInput {
  return scope.tenantWide
    ? {}
    : {
        student_program_enrollments: {
          programs: { organization_id: { in: scope.organizationIds } },
        },
      };
}

export async function assertResearchStaffInOrganization(
  prisma: PrismaService,
  tenantId: string,
  staffId: string,
  organizationId: string,
): Promise<void> {
  const found = await prisma.staff.findFirst({
    where: {
      id: staffId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!found) throw new NotFoundException(`Staff member ${staffId} not found`);
}

export function assertResearchProjectOrganization(
  scope: ActorOrganizationScope,
  organizationId: string,
): void {
  assertScopeCoversOrganization(scope, organizationId, 'the research school');
}

/** Validate whichever supervisor FKs were supplied against one school. */
export async function assertResearchSupervisorsInOrganization(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  staffIds: ReadonlyArray<string | undefined | null>,
): Promise<void> {
  for (const staffId of staffIds) {
    if (staffId) {
      await assertResearchStaffInOrganization(
        prisma,
        tenantId,
        staffId,
        organizationId,
      );
    }
  }
}
