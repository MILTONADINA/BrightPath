import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { assertInviterCanGrant } from './invitation-role-ceiling';
import { ACCOUNT_PROVISIONING_ROLES } from './inviter-authorizing-roles';
import { InvitationAcceptanceGuardError } from './onboarding-invitation-acceptance.guard';

export const INVITER_NO_LONGER_AUTHORIZED =
  'The person who sent this invitation no longer holds the authority to grant it';

/**
 * INV-AUTHZ-039 — an invitation grants only the authority its inviter still holds
 * when it is redeemed, not the authority they held when they issued it.
 *
 * Re-runs the issue-time role ceiling against the inviter's CURRENT role rows,
 * scoped to the school the grant lands in. A demoted or removed inviter fails
 * closed. Callers run this inside the acceptance transaction, after the claim,
 * so a thrown denial also rolls the claim back and the invitation stays
 * unconsumed.
 */
export async function assertInviterStillCanGrant(
  tx: Prisma.TransactionClient,
  invitation: { tenant_id: string; invited_by: string },
  grantedRole: string,
  organizationId: string | null,
): Promise<void> {
  try {
    await assertInviterCanGrant(
      tx,
      invitation.tenant_id,
      invitation.invited_by,
      grantedRole,
      organizationId,
      ACCOUNT_PROVISIONING_ROLES,
    );
  } catch (error) {
    if (
      error instanceof ForbiddenException ||
      error instanceof BadRequestException
    ) {
      throw new InvitationAcceptanceGuardError(INVITER_NO_LONGER_AUTHORIZED);
    }
    throw error;
  }
}
