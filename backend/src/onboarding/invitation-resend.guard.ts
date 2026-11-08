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
import {
  InvitationAcceptanceGuardError,
  validateInvitationOrganization,
} from './onboarding-invitation-acceptance.guard';
import {
  DOMAIN_ONBOARDING_REQUIRED,
  isCustomInvitationRoleSupported,
} from './custom-invitation-role.policy';

export interface ResendableInvitation {
  id: string;
  email: string;
  displayName: string;
  role: string;
}

/**
 * Rotate the exact pending row's credential and re-issue its expiry. The
 * previously delivered link stops matching (its digest is replaced), so a
 * resend never extends a delivered token. A failed provider send leaves the
 * new, undelivered token pending; the operator re-sends.
 */
export async function rotatePendingInvitationForResend(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  actorUserId: string | undefined,
  expiresAt: Date,
  newTokenHash: string,
): Promise<ResendableInvitation> {
  if (!actorUserId) {
    throw new ForbiddenException('Cannot authorize invitation resend');
  }
  const invitation = await prisma.user_invitations_v2.findFirst({
    where: { id, tenant_id: tenantId },
    omit: USER_INVITATIONS_V2_UNAPPLIED_OMIT,
  });
  if (!invitation) throw new NotFoundException('Invitation not found');
  if (invitation.status !== 'pending') {
    throw new ConflictException('Only pending invitations can be resent');
  }
  if (!invitation.email) {
    throw new ConflictException('Invitation has no email address');
  }

  // INV-TRUTH-004: role-ceiling authorization needs the complete distinct role
  // set; the shared resolver cannot hide a stronger grant behind a row cap.
  const roles = await resolveInviterRoles(
    prisma,
    tenantId,
    actorUserId,
    invitation.organization_id ?? null,
  );
  assertCanGrantRole(roles, invitation.role);
  if (!isCustomInvitationRoleSupported(invitation.role)) {
    throw new ConflictException(DOMAIN_ONBOARDING_REQUIRED);
  }
  try {
    await validateInvitationOrganization(prisma, invitation);
  } catch (error) {
    if (error instanceof InvitationAcceptanceGuardError) {
      throw new ConflictException(error.message);
    }
    throw error;
  }

  const rotated = await prisma.user_invitations_v2.updateMany({
    where: {
      id: invitation.id,
      tenant_id: tenantId,
      status: 'pending',
      invitation_token: invitation.invitation_token,
      updated_at: invitation.updated_at,
    },
    data: {
      invitation_token: newTokenHash,
      expires_at: expiresAt,
      updated_at: new Date(),
    },
  });
  if (rotated.count !== 1) {
    throw new ConflictException('Invitation is no longer pending');
  }
  return {
    id: invitation.id,
    email: invitation.email,
    displayName: invitation.display_name,
    role: invitation.role,
  };
}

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
  // resend; a duplicate-school prefix must not hide the actor's strongest role.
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
      updated_at: invitation.updated_at,
    },
    data: { status: 'cancelled', updated_at: new Date() },
  });
  if (cancelled.count !== 1) {
    throw new ConflictException('Invitation is no longer pending');
  }
  return invitation.id;
}
