import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';

export const COURSE_READ_ROLES = [
  'admin',
  'principal',
  'teacher',
  'hod',
  'student',
  'owner',
  'exam_officer',
] as const;

/** Program-course predicate for an already-resolved actor scope (US-52.1). */
export function programCourseWhereForScope(
  tenantId: string,
  scope: Awaited<ReturnType<typeof resolveActorCapabilityOrganizationScope>>,
): Prisma.program_coursesWhereInput {
  return {
    tenant_id: tenantId,
    ...(scope.tenantWide
      ? {}
      : { programs: { organization_id: { in: scope.organizationIds } } }),
  };
}

export async function resolveProgramCourseWhere(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<Prisma.program_coursesWhereInput> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  return programCourseWhereForScope(tenantId, scope);
}

export async function assertProgramInActorScope(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  programId: string,
  capabilityRoles: readonly string[],
): Promise<void> {
  const program = await prisma.programs.findFirst({
    where: { id: programId, tenant_id: tenantId },
    select: { id: true, organization_id: true },
  });
  if (!program) throw new NotFoundException('Program not found');
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  assertScopeCoversOrganization(
    scope,
    program.organization_id,
    'the program school',
  );
}
