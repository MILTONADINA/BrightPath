import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isCustomInvitationRoleSupported } from './custom-invitation-role.policy';
import type { Feature96InvitationReissueDto } from './dto/invitation-reissue.dto';
import {
  assertActorMayRevoke,
  loadRevocableInvitation,
  invitationVersion,
  type RevocableInvitation,
  type RevokeActor,
} from './invitation-revoke.helper';
import { notRevocable } from './invitation-revoke.policy';
import {
  InvitationAcceptanceGuardError,
  validateInvitationOrganization,
} from './onboarding-invitation-acceptance.guard';

/**
 * Feature 96 FR-009 (BP-INVITATION-REVOKE-001, OWNER-INVITE-001): helpers for
 * revoke-plus-re-issue. The old row is revoked by the shared CAS; a NEW row is
 * created with a fresh keyed-hash token and an expiry fixed at issue. No code
 * path here rewrites the token or expiry of an existing row.
 */

/** The fields the new invitation copies from the revoked one (same binding). */
export interface ReissueSource {
  email: string;
  username: string;
  display_name: string;
  phone: string | null;
  department_id: string | null;
  class_id: string | null;
}

type SourceReader = Pick<Prisma.TransactionClient, 'user_invitations_v2'>;

/**
 * Read the binding fields under explicit tenant + the invitation's own school
 * predicates (Prisma bypasses RLS). The e-mail stays server-side: it is used
 * for the new row and delivery only, never returned, logged or audited.
 */
export async function loadReissueSource(
  prisma: SourceReader,
  invitation: RevocableInvitation,
): Promise<ReissueSource> {
  const row = await prisma.user_invitations_v2.findFirst({
    where: {
      id: invitation.id,
      tenant_id: invitation.tenant_id,
      organization_id: invitation.organization_id,
    },
    select: {
      email: true,
      username: true,
      display_name: true,
      phone: true,
      department_id: true,
      class_id: true,
    },
  });
  // Staff-only e-mail invitations (OWNER-INVITE-001): no address, no re-issue.
  if (!row?.email) throw notRevocable();
  return { ...row, email: row.email };
}

/**
 * Issue-time checks the new invitation must pass, as the issue path applies
 * them: the role must be acceptable through the invitation ceremony and the
 * school binding must still exist in this tenant. Every refusal is the same
 * generic NOT_REVOCABLE answer (deny by default).
 */
export async function assertReissuable(
  prisma: Pick<Prisma.TransactionClient, 'organizations'>,
  invitation: RevocableInvitation,
): Promise<void> {
  if (!isCustomInvitationRoleSupported(invitation.role)) throw notRevocable();
  try {
    await validateInvitationOrganization(prisma, invitation);
  } catch (error) {
    if (error instanceof InvitationAcceptanceGuardError) throw notRevocable();
    throw error;
  }
}

export interface ReissuedInvitation {
  id: string;
  expires_at: Date;
  version: string;
}

/** Create the NEW pending row bound to the same e-mail/tenant/school/grant. */
export async function createReissuedInvitation(
  tx: Pick<Prisma.TransactionClient, 'user_invitations_v2'>,
  actor: RevokeActor,
  invitation: RevocableInvitation,
  source: ReissueSource,
  tokenHash: string,
  expiresAt: Date,
): Promise<ReissuedInvitation> {
  const now = new Date();
  const created = await tx.user_invitations_v2.create({
    data: {
      tenant_id: invitation.tenant_id,
      organization_id: invitation.organization_id,
      invited_by: actor.actorId,
      email: source.email,
      phone: source.phone,
      username: source.username,
      display_name: source.display_name,
      role: invitation.role,
      department_id: source.department_id,
      class_id: source.class_id,
      invitation_token: tokenHash,
      expires_at: expiresAt,
      status: 'pending',
      created_at: now,
      updated_at: now,
    },
    select: { id: true, expires_at: true, updated_at: true },
  });
  return {
    id: created.id,
    expires_at: created.expires_at,
    version: invitationVersion(created.updated_at),
  };
}

/** FR-010: the re-issue audit row carries ids and the reason class only. */
export async function writeInvitationReissueAudit(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  actor: RevokeActor,
  invitation: RevocableInvitation,
  reissued: ReissuedInvitation,
  dto: Feature96InvitationReissueDto,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      school_id: invitation.organization_id,
      user_id: actor.actorId,
      action: 'invitation.reissued',
      resource_type: 'invitation',
      resource_id: reissued.id,
      status: 'success',
      changes: {
        invitation_id: reissued.id,
        replaced_invitation_id: invitation.id,
        intended_grant: invitation.role,
        reason_class: dto.reason_class,
        base_version: dto.base_version,
        outcome: 'reissued',
      },
    },
  });
}

export interface ReissueReplayFact {
  invitation_id: string;
  actor_id: string;
  reason_class: string;
  reissued_invitation_id: string | null;
}

/** A caller-selected intent may name another invitation: authorize that too. */
export async function assertReissueReplayAuthority(
  prisma: Pick<Prisma.TransactionClient, 'user_roles' | 'user_invitations_v2'>,
  actor: RevokeActor,
  fact: ReissueReplayFact,
): Promise<void> {
  const invitation = await loadRevocableInvitation(
    prisma,
    actor,
    fact.invitation_id,
  );
  await assertActorMayRevoke(prisma, actor, invitation);
}

/**
 * Idempotency by intent_id: the same intent answers the same new invitation;
 * an intent already bound to another invitation, actor, reason or to a plain
 * revoke is a reuse conflict.
 */
export function assertReplayMatches(
  fact: ReissueReplayFact,
  actor: RevokeActor,
  invitationId: string,
  dto: Feature96InvitationReissueDto,
): string {
  if (
    fact.invitation_id !== invitationId ||
    fact.actor_id !== actor.actorId ||
    fact.reason_class !== dto.reason_class ||
    !fact.reissued_invitation_id
  ) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent id is already bound to a different request.',
    });
  }
  return fact.reissued_invitation_id;
}

/** Log line for re-issue outcomes: invitation ids and result class only. */
export function invitationReissueLogLine(
  invitationId: string,
  result: 'reissued' | 'refused' | 'delivery_not_confirmed',
  newInvitationId?: string,
): string {
  return `invitation reissue invitation_id=${invitationId}${
    newInvitationId ? ` new_invitation_id=${newInvitationId}` : ''
  } result=${result}`;
}
