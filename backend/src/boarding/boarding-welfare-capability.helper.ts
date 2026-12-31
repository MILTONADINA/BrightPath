import type { Prisma } from '@prisma/client';
import { liveBoardingAssignmentWhere } from './assignment-lifecycle.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingBedAllocationWhere,
  boardingRecordOrganizationWhere,
} from './boarding-organization-scope.helper';

export type WelfareCapability = 'WELFARE_READ' | 'WELFARE_WRITE';

export type WelfareCapabilityReader = Pick<
  Prisma.TransactionClient,
  'bed_allocations' | 'boarding_welfare_assignments'
>;

/**
 * Whether the actor holds a welfare capability for one learner (CTO
 * 2026-11-10: a capability, never a role label). The capability must come from
 * an unrevoked assignment for the learner's occupied placement dormitory, in the
 * same tenant and leaf school. A learner with no placement has no dormitory, so
 * no assignment can cover them.
 */
export async function hasLearnerWelfareCapability(
  db: WelfareCapabilityReader,
  tenantId: string,
  actorId: string,
  studentId: string,
  capability: WelfareCapability,
  scope: ActorOrganizationScope,
): Promise<boolean> {
  const placement = await db.bed_allocations.findFirst({
    where: {
      ...boardingBedAllocationWhere(tenantId, scope),
      student_id: studentId,
      status: 'occupied',
    },
    select: { dormitory_id: true },
  });
  if (!placement) return false;
  const grant = await db.boarding_welfare_assignments.findFirst({
    where: {
      tenant_id: tenantId,
      dormitory_id: placement.dormitory_id,
      staff_user_id: actorId,
      capability,
      ...liveBoardingAssignmentWhere(),
      ...boardingRecordOrganizationWhere(scope),
    },
    select: { id: true },
  });
  return grant !== null;
}

/**
 * Whether the actor holds the capability for any dormitory in scope. Asked
 * before a learner is read, so a caller without the duty learns nothing about
 * one; the per-learner check above still decides.
 */
export async function holdsWelfareCapability(
  db: Pick<Prisma.TransactionClient, 'boarding_welfare_assignments'>,
  tenantId: string,
  actorId: string,
  capability: WelfareCapability,
  scope: ActorOrganizationScope,
): Promise<boolean> {
  const grant = await db.boarding_welfare_assignments.findFirst({
    where: {
      tenant_id: tenantId,
      staff_user_id: actorId,
      capability,
      ...liveBoardingAssignmentWhere(),
      ...boardingRecordOrganizationWhere(scope),
    },
    select: { id: true },
  });
  return grant !== null;
}
