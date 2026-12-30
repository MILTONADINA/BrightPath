import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type {
  Feature96InvitationRevokeDto,
  Feature96InvitationRevokeResponseDto,
} from './dto/invitation-revoke.dto';
import {
  assertActorMayRevoke,
  casRevokeInvitation,
  isExpiredInvitation,
  loadRevocableInvitation,
  type RevocableInvitation,
  type RevokeActor,
} from './invitation-revoke.helper';
import { notRevocable } from './invitation-revoke.policy';
import {
  invitationRevokeLogLine,
  writeInvitationRevokeAudit,
  type InvitationRevokeAuditOutcome,
} from './invitation-revoke-audit.helper';

/**
 * Feature 96 (BP-INVITATION-REVOKE-001): revoke one unused invitation.
 *
 * Revocation targets only the invitation row: no principal, grant, role row
 * or session is read for change or altered (FR-007). The legacy
 * `POST /invitations/:id/cancel` is retired (FR-012); this is the only route
 * that revokes. Revocation sends no message to the invitee (O-96-1).
 */
@Injectable()
export class InvitationRevokeService {
  private readonly logger = new Logger(InvitationRevokeService.name);

  constructor(private readonly prisma: PrismaService) {}

  async revoke(
    actor: RevokeActor,
    invitationId: string,
    dto: Feature96InvitationRevokeDto,
  ): Promise<Feature96InvitationRevokeResponseDto> {
    // CTO-IDEMPOTENCY-REJECT-001: even a stored outcome requires current
    // visibility and delegation authority. Terminal state is checked AFTER replay.
    const invitation = await loadRevocableInvitation(
      this.prisma,
      actor,
      invitationId,
    );
    await assertActorMayRevoke(this.prisma, actor, invitation);
    const replay = await this.prisma.invitation_revocations.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (
        replay.invitation_id !== invitationId ||
        replay.actor_id !== actor.actorId ||
        replay.reason_class !== dto.reason_class
      ) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
          message: 'This intent id is already bound to a different revocation.',
        });
      }
      return this.revoked(replay.invitation_id, replay.revoked_version);
    }

    if (
      invitation.status !== 'pending' ||
      isExpiredInvitation(invitation, new Date())
    ) {
      const outcome: InvitationRevokeAuditOutcome = isExpiredInvitation(
        invitation,
        new Date(),
      )
        ? 'noop_expired'
        : 'noop_not_pending';
      await this.auditNoop(actor, invitation, dto, outcome);
      throw notRevocable();
    }

    const version = await this.prisma.$transaction(async (tx) => {
      const newVersion = await casRevokeInvitation(
        tx,
        invitation,
        dto.base_version,
      );
      if (!newVersion) return null;
      await tx.invitation_revocations.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: invitation.organization_id,
          invitation_id: invitation.id,
          base_version: dto.base_version,
          revoked_version: newVersion,
          actor_id: actor.actorId,
          reason_class: dto.reason_class,
          intended_grant: invitation.role,
          intent_id: dto.intent_id,
        },
      });
      // INV-CONC-002: the audit row commits or rolls back with the revocation.
      await writeInvitationRevokeAudit(tx, {
        ...this.auditBase(actor, invitation, dto),
        outcome: 'revoked',
      });
      return newVersion;
    });
    if (!version) {
      // CAS lost: accept, another revoke or a re-issue changed the row first.
      this.logger.log(invitationRevokeLogLine(invitation.id, 'refused'));
      throw notRevocable();
    }
    this.logger.log(invitationRevokeLogLine(invitation.id, 'revoked'));
    return this.revoked(invitation.id, version);
  }

  private revoked(
    invitationId: string,
    version: string,
  ): Feature96InvitationRevokeResponseDto {
    return { invitation_id: invitationId, status: 'revoked', version };
  }

  private auditBase(
    actor: RevokeActor,
    invitation: RevocableInvitation,
    dto: Feature96InvitationRevokeDto,
  ) {
    return {
      tenantId: actor.tenantId,
      organizationId: invitation.organization_id,
      actorId: actor.actorId,
      invitationId: invitation.id,
      intendedGrant: invitation.role,
      reasonClass: dto.reason_class,
      baseVersion: dto.base_version,
    };
  }

  /** Edge case: revoking an expired/terminal invitation is an audited no-op. */
  private async auditNoop(
    actor: RevokeActor,
    invitation: RevocableInvitation,
    dto: Feature96InvitationRevokeDto,
    outcome: InvitationRevokeAuditOutcome,
  ): Promise<void> {
    await writeInvitationRevokeAudit(this.prisma, {
      ...this.auditBase(actor, invitation, dto),
      outcome,
    });
    this.logger.log(invitationRevokeLogLine(invitation.id, outcome));
  }
}
