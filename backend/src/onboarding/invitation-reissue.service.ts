import {
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import type {
  Feature96InvitationReissueDto,
  Feature96InvitationReissueResponseDto,
} from './dto/invitation-reissue.dto';
import {
  assertActorMayRevoke,
  casRevokeInvitation,
  invitationVersion,
  isExpiredInvitation,
  loadRevocableInvitation,
  type RevokeActor,
} from './invitation-revoke.helper';
import { notRevocable } from './invitation-revoke.policy';
import { writeInvitationRevokeAudit } from './invitation-revoke-audit.helper';
import {
  assertReissuable,
  assertReissueReplayAuthority,
  assertReplayMatches,
  createReissuedInvitation,
  invitationReissueLogLine,
  loadReissueSource,
  writeInvitationReissueAudit,
} from './invitation-reissue.helper';
import { reissueResponse } from './invitation-reissue-response.helper';
import { deliverReissuedInvitation } from './invitation-reissue-delivery.helper';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { OnboardingInvitationSetupLinkIssuer } from './onboarding-invitation-setup-link.helper';
import {
  INVITATION_EXPIRY_MS,
  hashInvitationToken,
  issueInvitationToken,
} from './invitation-token.helper';

/**
 * Feature 96 FR-009 (BP-INVITATION-REVOKE-001, OWNER-INVITE-001): re-send is
 * revoke plus re-issue. In ONE transaction the pending row is revoked by the
 * shared compare-and-set (same class gate FR-012, same authority/ceiling
 * re-check FR-011) and a NEW row is created with a fresh keyed-hash token and
 * a 72-hour expiry fixed at issue. The old link then fails with the generic
 * INVITATION.INVALID response. Idempotent by intent_id.
 */
@Injectable()
export class InvitationReissueService {
  private readonly logger = new Logger(InvitationReissueService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
    private readonly redirects: RedirectAllowlistService,
    @Optional()
    private readonly setupLinks?: OnboardingInvitationSetupLinkIssuer,
  ) {}

  async reissue(
    actor: RevokeActor,
    invitationId: string,
    dto: Feature96InvitationReissueDto,
  ): Promise<Feature96InvitationReissueResponseDto> {
    // CTO-IDEMPOTENCY-REJECT-001 applies to revoke-plus-reissue as well.
    // FR-011 / INV-CONC-008: replay is not an authorization grant.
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
      await assertReissueReplayAuthority(this.prisma, actor, replay);
      const newId = assertReplayMatches(replay, actor, invitationId, dto);
      return this.replayed(actor, replay.organization_id, invitationId, newId);
    }

    if (
      invitation.status !== 'pending' ||
      isExpiredInvitation(invitation, new Date())
    ) {
      // Expired/terminal invitations are not re-issued here (open question).
      throw notRevocable();
    }
    await assertReissuable(this.prisma, invitation);
    const source = await loadReissueSource(this.prisma, invitation);

    const token = issueInvitationToken();
    const expiresAt = new Date(Date.now() + INVITATION_EXPIRY_MS);
    const reissued = await this.prisma.$transaction(async (tx) => {
      const revokedVersion = await casRevokeInvitation(
        tx,
        invitation,
        dto.base_version,
      );
      if (!revokedVersion) return null;
      const created = await createReissuedInvitation(
        tx,
        actor,
        invitation,
        source,
        hashInvitationToken(token),
        expiresAt,
      );
      await tx.invitation_revocations.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: invitation.organization_id,
          invitation_id: invitation.id,
          base_version: dto.base_version,
          revoked_version: revokedVersion,
          actor_id: actor.actorId,
          reason_class: dto.reason_class,
          intended_grant: invitation.role,
          intent_id: dto.intent_id,
          reissued_invitation_id: created.id,
        },
      });
      // INV-CONC-002: both audit rows commit or roll back with the change.
      await writeInvitationRevokeAudit(tx, {
        tenantId: actor.tenantId,
        organizationId: invitation.organization_id,
        actorId: actor.actorId,
        invitationId: invitation.id,
        intendedGrant: invitation.role,
        reasonClass: dto.reason_class,
        baseVersion: dto.base_version,
        outcome: 'revoked',
      });
      await writeInvitationReissueAudit(tx, actor, invitation, created, dto);
      return created;
    });
    if (!reissued) {
      // CAS lost: accept, a revoke or another re-issue changed the row first.
      this.logger.log(invitationReissueLogLine(invitation.id, 'refused'));
      throw notRevocable();
    }
    const delivered = await deliverReissuedInvitation(
      this.emailService,
      this.configService,
      source,
      invitation.role,
      token,
      this.redirects,
    );
    // Feature 05 FR-003: fresh single-use setup link, never a browser password.
    await this.setupLinks?.issueForInvitation({
      tenantId: actor.tenantId,
      email: source.email,
      actorUserId: actor.actorId,
    });
    this.logger.log(
      invitationReissueLogLine(
        invitation.id,
        delivered ? 'reissued' : 'delivery_not_confirmed',
        reissued.id,
      ),
    );
    return reissueResponse(invitation.id, reissued, delivered);
  }

  /** Same intent: answer the same new invitation; no second e-mail. */
  private async replayed(
    actor: RevokeActor,
    organizationId: string | null,
    replacedId: string,
    newId: string,
  ): Promise<Feature96InvitationReissueResponseDto> {
    const row = await this.prisma.user_invitations_v2.findFirst({
      where: {
        id: newId,
        tenant_id: actor.tenantId,
        organization_id: organizationId,
      },
      select: { id: true, expires_at: true, updated_at: true },
    });
    if (!row) throw new NotFoundException('Invitation not found');
    return reissueResponse(
      replacedId,
      {
        id: row.id,
        expires_at: row.expires_at,
        version: invitationVersion(row.updated_at),
      },
      null,
    );
  }
}
