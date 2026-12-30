import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { liveBoardingAssignmentWhere } from './assignment-lifecycle.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

type PlacementCapabilityReader = Pick<
  Prisma.TransactionClient,
  'boarding_placement_assignments'
>;

/**
 * Whether the actor holds the BOARDING_PLACE capability for one dormitory in
 * one school (BP-BOARDING-PLACE-001, US-06.2 / FR-002; CTO review 2026-11-10:
 * a capability, never a role label). The grant must be unrevoked, in the same
 * tenant, pinned to the dormitory's own school, and that school must lie inside
 * the actor's school scope.
 */
export async function hasPlacementCapability(
  db: PlacementCapabilityReader,
  tenantId: string,
  actorId: string,
  dormitoryId: string,
  organizationId: string,
  scope: ActorOrganizationScope,
): Promise<boolean> {
  if (!scope.tenantWide && !scope.organizationIds.includes(organizationId)) {
    return false;
  }
  const grant = await db.boarding_placement_assignments.findFirst({
    where: {
      tenant_id: tenantId,
      dormitory_id: dormitoryId,
      organization_id: organizationId,
      staff_user_id: actorId,
      capability: 'BOARDING_PLACE',
      ...liveBoardingAssignmentWhere(),
    },
    select: { id: true },
  });
  return grant !== null;
}

/** Typed refusal: the actor has no BOARDING_PLACE grant for this dormitory. */
export function placementCapabilityRequired() {
  return new ForbiddenException({
    code: 'BOARDING_CAPABILITY_REQUIRED',
    message: 'BOARDING_PLACE capability required for this dormitory',
  });
}
