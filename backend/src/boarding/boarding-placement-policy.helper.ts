import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';

type PolicyReader = Pick<
  Prisma.TransactionClient,
  'boarding_placement_policy_versions'
>;

export interface PlacementPolicyInput {
  intent_id: string;
  inclusive_placement_review: boolean;
  safeguarding_review_required: boolean;
}

/**
 * The placement policy in force for a school: the highest configured version.
 * There is no default. A school that has not configured its policy cannot
 * place a learner (LB-07): the refusal is typed, not silent.
 */
export async function requirePlacementPolicy(
  tx: PolicyReader,
  tenantId: string,
  organizationId: string,
) {
  const policy = await tx.boarding_placement_policy_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    orderBy: { version: 'desc' },
  });
  if (!policy) {
    throw new ConflictException({
      code: 'PLACEMENT_POLICY_NOT_CONFIGURED',
      message: 'Placement policy is not configured for this school',
    });
  }
  return policy;
}

/**
 * A policy that requires a safeguarding or inclusive review refuses a placement
 * that carries no review note. The note is the only review evidence stored on
 * the placement.
 */
export function assertPlacementReview(
  policy: {
    inclusive_placement_review: boolean;
    safeguarding_review_required: boolean;
  },
  reviewNote: string | null | undefined,
) {
  const reviewed = !!reviewNote?.trim();
  if (
    (policy.safeguarding_review_required ||
      policy.inclusive_placement_review) &&
    !reviewed
  ) {
    throw new BadRequestException({
      code: 'SAFEGUARDING_REVIEW_REQUIRED',
      message: 'This school policy requires a safeguarding review note',
    });
  }
}

/**
 * Configures a new policy version for a school. Versions are append-only and a
 * placement records the version it was made under. Replaying the same intent
 * returns the stored version; a different payload under the same intent is a
 * conflict.
 */
export async function configurePlacementPolicy(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  actorId: string,
  input: PlacementPolicyInput,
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
    const replay = await tx.boarding_placement_policy_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: input.intent_id },
    });
    if (replay) {
      if (
        replay.organization_id === organizationId &&
        replay.inclusive_placement_review ===
          input.inclusive_placement_review &&
        replay.safeguarding_review_required ===
          input.safeguarding_review_required
      ) {
        return replay;
      }
      throw new ConflictException({
        code: 'INTENT_CONFLICT',
        message: 'Intent id was used for another policy version',
      });
    }
    const latest = await tx.boarding_placement_policy_versions.findFirst({
      where: { tenant_id: tenantId, organization_id: organizationId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    return tx.boarding_placement_policy_versions.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        version: (latest?.version ?? 0) + 1,
        inclusive_placement_review: input.inclusive_placement_review,
        safeguarding_review_required: input.safeguarding_review_required,
        configured_by: actorId,
        intent_id: input.intent_id,
      },
    });
  });
}
