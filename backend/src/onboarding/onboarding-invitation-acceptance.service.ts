import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import * as acceptanceGuard from './onboarding-invitation-acceptance.guard';
import {
  INVITATION_PREVIEW_SELECT,
  toInvitationPreview,
} from './invitation-preview.helper';
import { ensureInvitationPublicUser } from './onboarding-invitation-public-user.helper';
import { writeInvitationAcceptanceAudit } from './onboarding-invitation-audit.helper';
import { provisionInvitedPrincipal } from './onboarding-principal-invitation.helper';
import { writeAcceptedProfile } from './onboarding-invitation-profile.helper';
import { toInvitationAcceptanceFailure } from './onboarding-invitation-acceptance-failure.helper';
import { USER_INVITATIONS_V2_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { invitationTokenDigestCandidates } from './invitation-token.helper';
import { assertInvitedAddressConfirmed } from './onboarding-invitation-confirmed-email.helper';
import { assertInviterStillCanGrant } from './onboarding-invitation-inviter-ceiling.helper';
import { invitationAcceptPrecheck } from './invitation-accept-precheck.helper';
import {
  INVITATION_INVALID_MESSAGE,
  genericInvitationFailure,
  invitationFailureLogLine,
} from './invitation-generic-failure.helper';

export interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
  email?: string;
}

/**
 * OnboardingInvitationAcceptanceService — invitation-acceptance persistence
 * logic (token lookup + acceptance transaction) split out of the
 * OnboardingInvitationsController so the controller handlers stay thin.
 */
@Injectable()
export class OnboardingInvitationAcceptanceService {
  private readonly logger = new Logger(
    OnboardingInvitationAcceptanceService.name,
  );

  constructor(private readonly prisma: PrismaService) {}

  async getInvitationByToken(token: string) {
    try {
      const invitation = await this.prisma.user_invitations_v2.findFirst({
        where: {
          invitation_token: { in: invitationTokenDigestCandidates(token) },
          status: 'pending',
          expires_at: { gt: new Date() },
        },
        select: INVITATION_PREVIEW_SELECT,
      });
      if (!invitation) return { error: INVITATION_INVALID_MESSAGE };
      return toInvitationPreview(invitation);
    } catch {
      return { error: INVITATION_INVALID_MESSAGE };
    }
  }

  // envelope: intentional 200 — the portal accept-invitation flow branches
  // on the body (setup.ts acceptInvitation: `if (data.error) throw ...`),
  // not the HTTP status; switching these negative outcomes to thrown 4xx
  // would change the surfaced message contract (SG-29/BDB-12 reviewed).
  async acceptInvitation(user: AuthenticatedUser, dto: AcceptInvitationDto) {
    try {
      const candidates = invitationTokenDigestCandidates(dto.invitationToken);
      const invitation = await this.prisma.user_invitations_v2.findFirst({
        where: { invitation_token: { in: candidates }, status: 'pending' },
        omit: USER_INVITATIONS_V2_UNAPPLIED_OMIT,
      });
      // Feature 96 (FR-009, US-96.3): unknown, revoked, used, expired,
      // different-email and other-tenant links all answer one generic body;
      // the cause is logged as a class with the invitation id only.
      const failure = invitationAcceptPrecheck(invitation, user, new Date());
      if (failure || !invitation) {
        this.logger.log(
          invitationFailureLogLine(
            failure ?? 'not_found_or_used',
            invitation?.id,
          ),
        );
        return genericInvitationFailure();
      }
      // FR-005: the claim predicate uses the digest the row actually stores.
      const tokenHash =
        candidates.find((c) => c === invitation.invitation_token) ??
        candidates[0];

      await this.prisma.$transaction(async (tx) => {
        const acceptedAt = new Date();
        // AUTH-004: the token email claim is a hint; the provider-confirmed
        // address of this subject must be the invited one.
        await assertInvitedAddressConfirmed(tx, invitation, user.sub);
        const {
          organizationId,
          role: acceptedRole,
          provisionsPrincipal,
        } = await acceptanceGuard.claimInvitation(
          tx,
          invitation,
          tokenHash,
          acceptedAt,
        );
        // INV-AUTHZ-039: the inviter must still hold the grant at redemption.
        // A throw here rolls back the claim above, leaving the invitation unconsumed.
        await assertInviterStillCanGrant(
          tx,
          invitation,
          acceptedRole,
          organizationId,
        );

        // This deliberately reads the caller's own globally-unique profile id
        // without tenant scope so an existing foreign tenant is detected rather
        // than overwritten by the invitation tenant.
        const existingProfile = await tx.profiles.findUnique({
          where: { id: user.sub },
          select: {
            tenant_id: true,
            organization_id: true,
            full_name: true,
            email: true,
          },
        });
        if (
          existingProfile?.tenant_id &&
          existingProfile.tenant_id !== invitation.tenant_id
        ) {
          throw new acceptanceGuard.InvitationAcceptanceGuardError(
            acceptanceGuard.CROSS_TENANT_ACCOUNT,
          );
        }

        const auditUserId = await ensureInvitationPublicUser(
          tx,
          user.sub,
          invitation,
          user.email,
        );

        await writeAcceptedProfile(
          tx,
          user.sub,
          invitation,
          organizationId,
          existingProfile,
        );
        let staffId: string | null = null;
        if (provisionsPrincipal) {
          if (!organizationId) {
            throw new acceptanceGuard.InvitationAcceptanceGuardError(
              acceptanceGuard.INVALID_ORGANIZATION,
            );
          }
          staffId = await provisionInvitedPrincipal(
            tx,
            invitation,
            user.sub,
            organizationId,
            acceptedAt,
          );
        }
        await tx.user_roles.create({
          data: {
            user_id: user.sub,
            tenant_id: invitation.tenant_id,
            organization_id: organizationId,
            role: acceptedRole,
          },
        });
        // INV-CONC-002: the audit row commits or rolls back with the grant.
        await writeInvitationAcceptanceAudit(tx, {
          acceptedRole,
          organizationId,
          auditUserId,
          invitation,
        });
        return { acceptedRole, organizationId, auditUserId, staffId };
      });

      return { success: true };
    } catch (error) {
      // INV-SEC-005: a guard message is ours and safe to surface; anything else
      // is logged server-side and answered generically. String(error) here fed
      // the raw Prisma invocation text (query + tenant_id) into a 200 body the
      // global filter never gets to redact.
      return toInvitationAcceptanceFailure(this.logger, user.sub, error);
    }
  }
}
