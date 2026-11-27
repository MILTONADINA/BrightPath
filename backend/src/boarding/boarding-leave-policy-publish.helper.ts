import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';

export interface LeavePolicyInput {
  intent_id: string;
  policy_reference: string;
}

/**
 * Publishes a new leave policy version for a school (BP-BOARDING-LEAVE-APPROVE-001).
 * Versions are append-only; a decision records the version it was judged under.
 * Replaying the same intent returns the stored version; the same intent with a
 * different payload is a conflict. Separate from the placement policy.
 */
export async function configureLeavePolicy(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  actorId: string,
  input: LeavePolicyInput,
  scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
) {
  // AUTHFIELD-BOARDING-001: the caller-named leaf itself must be covered. A
  // spread `id: { in: scope }` after `id` REPLACES the id filter, so any school
  // in scope would have satisfied the lookup while the write used the named one.
  if (!scopeCoversOrganization(scope, organizationId)) {
    throw new NotFoundException('School not found');
  }
  const school = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) throw new NotFoundException('School not found');
  return prisma.$transaction(async (tx) => {
    const replay = await tx.boarding_leave_policy_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: input.intent_id },
    });
    if (replay) {
      if (
        replay.organization_id === organizationId &&
        replay.policy_reference === input.policy_reference
      ) {
        return replay;
      }
      throw new ConflictException({
        code: 'INTENT_CONFLICT',
        message: 'Intent id was used for another leave policy version',
      });
    }
    const latest = await tx.boarding_leave_policy_versions.findFirst({
      where: { tenant_id: tenantId, organization_id: organizationId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    return tx.boarding_leave_policy_versions.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        version: (latest?.version ?? 0) + 1,
        policy_reference: input.policy_reference,
        configured_by: actorId,
        intent_id: input.intent_id,
      },
    });
  });
}
