import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  TRANSFERABLE_PRINCIPAL_ROLES,
  type TransferablePrincipalAssignment,
  type TransferablePrincipalRole,
} from '../auth/principal-transfer-role.helper';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';

const TRANSFER_REVIEW_ROLES = ['admin', 'principal', 'owner'] as const;

type TransferAuthorizationClient = Pick<Prisma.TransactionClient, 'user_roles'>;

/** Resolve one unambiguous source school and bind the reviewer's authority to it. */
export async function authorizeOrganizationTransferReview(
  prisma: TransferAuthorizationClient,
  tenantId: string,
  reviewerId: string,
  sourcePrincipalId: string,
): Promise<TransferablePrincipalAssignment> {
  const assignments = await prisma.user_roles.findMany({
    where: {
      tenant_id: tenantId,
      user_id: sourcePrincipalId,
      role: { in: [...TRANSFERABLE_PRINCIPAL_ROLES] },
    },
    select: { id: true, role: true, organization_id: true },
    orderBy: [{ role: 'asc' }, { created_at: 'asc' }, { id: 'asc' }],
    take: 2,
  });
  if (assignments.length !== 1) {
    throw new BadRequestException(
      assignments.length === 0
        ? 'Source user is not currently a principal of this tenant'
        : 'Source principal assignment is ambiguous; transfer requires operator review',
    );
  }
  const assignment = assignments[0] as TransferablePrincipalAssignment & {
    role: TransferablePrincipalRole;
  };
  const reviewerScope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    reviewerId,
    TRANSFER_REVIEW_ROLES,
  );
  assertScopeCoversOrganization(
    reviewerScope,
    assignment.organization_id,
    'the source principal school',
  );
  return assignment;
}
