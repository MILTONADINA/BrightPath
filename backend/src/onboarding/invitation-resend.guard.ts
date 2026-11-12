import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { USER_INVITATIONS_V2_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import {
  assertCanGrantRole,
  resolveInviterRoles,
} from './invitation-role-ceiling';

/*
 * Feature 96 FR-009 (OWNER-INVITE-001): the former same-row resend
 * (rotatePendingInvitationForResend: token rotation + expiry reset) is
 * removed. A delivered token is never extended; re-send is revoke plus a NEW
 * invitation (invitation-reissue.service.ts).
 */

/**
 * Cancel is terminal, so the actor must still be allowed to grant the stored
 * role and may win only while the exact row remains pending.
 */
export async function cancelPendingInvitation(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorUserId: string | undefined,
): Promise<string> {
  if (!actorUserId) {
    throw new ForbiddenException('Cannot authorize invitation cancellation');
  }
  const invitation = await prisma.user_invitations_v2.findFirst({
    where: { id, tenant_id: tenantId },
    omit: USER_INVITATIONS_V2_UNAPPLIED_OMIT,
  });
  if (!invitation) throw new NotFoundException('Invitation not found');
  if (invitation.status !== 'pending') {
    throw new ConflictException('Only pending invitations can be cancelled');
  }
  // INV-TRUTH-004: cancellation uses the same exhaustive role-ceiling check as
  // revoke; a duplicate-school prefix must not hide the actor's strongest role.
  const roles = await resolveInviterRoles(
    prisma,
    tenantId,
    actorUserId,
    invitation.organization_id ?? null,
  );
  assertCanGrantRole(roles, invitation.role);
  const cancelled = await prisma.user_invitations_v2.updateMany({
    where: {
      id: invitation.id,
      tenant_id: tenantId,
      status: 'pending',
      invitation_token: invitation.invitation_token,
    },
    data: { status: 'cancelled', updated_at: new Date() },
  });
  if (cancelled.count !== 1) {
    throw new ConflictException('Invitation is no longer pending');
  }
  return invitation.id;
}
