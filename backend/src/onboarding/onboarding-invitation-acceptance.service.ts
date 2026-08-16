import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';
import * as acceptanceGuard from './onboarding-invitation-acceptance.guard';
import {
  INVITATION_PREVIEW_SELECT,
  toInvitationPreview,
} from './invitation-preview.helper';
import { ensureInvitationPublicUser } from './onboarding-invitation-public-user.helper';
import { recordInvitationAcceptanceAudit } from './onboarding-invitation-audit.helper';
import { provisionInvitedPrincipal } from './onboarding-principal-invitation.helper';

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
          invitation_token: token,
          status: 'pending',
          expires_at: { gt: new Date() },
        },
        select: INVITATION_PREVIEW_SELECT,
      });
      if (!invitation) return { error: 'Invitation not found or expired' };
      return toInvitationPreview(invitation);
    } catch {
      return { error: 'Failed to fetch invitation' };
    }
  }

  // envelope: intentional 200 — the portal accept-invitation flow branches
  // on the body (setup.ts acceptInvitation: `if (data.error) throw ...`),
  // not the HTTP status; switching these negative outcomes to thrown 4xx
  // would change the surfaced message contract (SG-29/BDB-12 reviewed).
  async acceptInvitation(user: AuthenticatedUser, dto: AcceptInvitationDto) {
    try {
      const invitation = await this.prisma.user_invitations_v2.findFirst({
        where: { invitation_token: dto.invitationToken, status: 'pending' },
      });
      if (!invitation)
        return {
          success: false,
          error: 'Invitation not found or already accepted',
        };
      if (invitation.expires_at < new Date())
        return { success: false, error: 'Invitation has expired' };

      // R18-12: fail CLOSED. When the invitation is bound to an email, reject
      // unless the caller's JWT carries that exact email. Previously this also
      // required `userEmail` to be truthy, so a token-bearer whose JWT lacks an
      // email claim (phone-only / SSO identities) bypassed the binding check
      // entirely and acquired the invited role+tenant.
      const userEmail = user.email?.toLowerCase();
      const invitationEmail = invitation.email?.toLowerCase();
      if (invitationEmail && invitationEmail !== userEmail) {
        return {
          success: false,
          error: 'This invitation was sent to a different email address',
        };
      }
      if (user.tenant_id && user.tenant_id !== invitation.tenant_id) {
        return {
          success: false,
          error: acceptanceGuard.CROSS_TENANT_ACCOUNT,
        };
      }

      const accepted = await this.prisma.$transaction(async (tx) => {
        const acceptedAt = new Date();
        const {
          organizationId,
          role: acceptedRole,
          provisionsPrincipal,
        } = await acceptanceGuard.claimInvitation(
          tx,
          invitation,
          dto.invitationToken,
          acceptedAt,
        );

        // This deliberately reads the caller's own globally-unique profile id
        // without tenant scope so an existing foreign tenant is detected rather
        // than overwritten by the invitation tenant.
        const existingProfile = await tx.profiles.findUnique({
          where: { id: user.sub },
          select: { tenant_id: true },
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

        const profileData = {
          tenant_id: invitation.tenant_id,
          // Dual-write during the school_id → organization_id transition
          // (Q-3). Both columns share the same FK target (organizations.id).
          school_id: organizationId,
          organization_id: organizationId,
          full_name: invitation.display_name,
          email: invitation.email,
        };
        if (existingProfile) {
          const updated = await tx.profiles.updateMany({
            where: {
              id: user.sub,
              OR: [{ tenant_id: invitation.tenant_id }, { tenant_id: null }],
            },
            data: profileData,
          });
          if (updated.count !== 1) {
            throw new acceptanceGuard.InvitationAcceptanceGuardError(
              acceptanceGuard.CROSS_TENANT_ACCOUNT,
            );
          }
        } else {
          await tx.profiles.create({
            data: { id: user.sub, ...profileData },
          });
        }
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
            // invitation.school_id is itself an organization_id (the
            // user_invitations_v2.school_id column also FKs to
            // organizations(id), pending its own rename — see
            // docs/CTO_QUALITY_STATE.md). Drop the value into the now
            // correctly-named user_roles.organization_id field.
            organization_id: organizationId,
            role: acceptedRole,
          },
        });
        return { acceptedRole, organizationId, auditUserId, staffId };
      });

      await recordInvitationAcceptanceAudit(this.prisma, this.logger, {
        ...accepted,
        invitation,
      });

      return { success: true };
    } catch (error) {
      if (error instanceof acceptanceGuard.InvitationAcceptanceGuardError) {
        return { success: false, error: error.message };
      }
      // R71-12: the role-grant onboarding transaction failing was swallowed with
      // no operator observability — log it (Sentry picks up logger.error) before
      // returning the {success:false,error} envelope the portal branches on.
      this.logger.error(
        `acceptInvitation failed (user=${user.sub})`,
        error instanceof Error ? error.stack : String(error),
      );
      return { success: false, error: String(error) };
    }
  }
}
