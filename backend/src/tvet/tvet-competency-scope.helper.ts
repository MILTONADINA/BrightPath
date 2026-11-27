import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isInstructorOnlyCaller } from './tvet-instructor-scope.helper';
import {
  MISSING_TVET_ACTOR,
  TVET_UNIT_READ_ROLES,
  competencyUnitOrganizationWhere,
  programOrganizationWhere,
  resolveTvetOrganizationScope,
} from './tvet-organization-scope.helper';

export interface TvetUnitCaller {
  actorUserId?: string;
  roles?: string[];
}

export async function competencyUnitScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  caller?: TvetUnitCaller,
  capabilityRoles: readonly string[] = TVET_UNIT_READ_ROLES,
): Promise<Prisma.competency_unitsWhereInput> {
  const actorUserId = caller?.actorUserId ?? MISSING_TVET_ACTOR;
  const scope = await resolveTvetOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  const staff = await prisma.staff.findFirst({
    where: { user_id: actorUserId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  const instructorOnly = isInstructorOnlyCaller({
    userId: staff?.id ?? actorUserId,
    roles: caller?.roles,
  });
  return {
    ...competencyUnitOrganizationWhere(scope),
    ...(instructorOnly
      ? {
          tvet_unit_instructor_assignments: {
            some: {
              tenant_id: tenantId,
              instructor_id: staff?.id ?? actorUserId,
              is_active: true,
            },
          },
        }
      : {}),
  };
}

export async function assertTvetProgramForActor(
  prisma: PrismaService,
  tenantId: string,
  programId: string,
  caller: TvetUnitCaller | undefined,
  capabilityRoles: readonly string[],
) {
  const scope = await resolveTvetOrganizationScope(
    prisma,
    tenantId,
    caller?.actorUserId ?? MISSING_TVET_ACTOR,
    capabilityRoles,
  );
  const program = await prisma.programs.findFirst({
    where: {
      id: programId,
      tenant_id: tenantId,
      ...programOrganizationWhere(scope),
    },
    select: { id: true },
  });
  if (!program) throw new NotFoundException('Program not found');
}
