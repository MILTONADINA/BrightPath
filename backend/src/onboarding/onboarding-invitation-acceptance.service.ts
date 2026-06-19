import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AcceptInvitationDto } from './dto/accept-invitation.dto';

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

  /** Look up a pending invitation by its token. Public — pre-auth. */
  async getInvitationByToken(token: string) {
    try {
      const invitation = await this.prisma.user_invitations_v2.findFirst({
        where: { invitation_token: token, status: 'pending' },
      });
      if (!invitation) return { error: 'Invitation not found or expired' };
      return invitation;
    } catch {
      return { error: 'Failed to fetch invitation' };
    }
  }

  /** Accept an invitation by token and authenticated user. */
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

      await this.prisma.$transaction(async (tx) => {
        await tx.user_invitations_v2.update({
          where: { id: invitation.id },
          data: { status: 'accepted', accepted_at: new Date() },
        });
        const profileData = {
          tenant_id: invitation.tenant_id,
          // Dual-write during the school_id → organization_id transition
          // (Q-3). Both columns share the same FK target (organizations.id).
          school_id: invitation.school_id,
          organization_id: invitation.school_id,
          full_name: invitation.display_name,
          email: invitation.email,
        };
        await tx.profiles.upsert({
          where: { id: user.sub },
          update: profileData,
          create: { id: user.sub, ...profileData },
        });
        await tx.user_roles.create({
          data: {
            user_id: user.sub,
            tenant_id: invitation.tenant_id,
            // invitation.school_id is itself an organization_id (the
            // user_invitations_v2.school_id column also FKs to
            // organizations(id), pending its own rename — see
            // docs/CTO_QUALITY_STATE.md). Drop the value into the now
            // correctly-named user_roles.organization_id field.
            organization_id: invitation.school_id,
            role: invitation.role,
          },
        });
        await tx.audit_logs
          .create({
            data: {
              user_id: user.sub,
              action: 'invitation_accepted',
              resource_type: 'invitation',
              resource_id: invitation.id,
              status: 'success',
              changes: {
                role: invitation.role,
                invited_by: invitation.invited_by,
                tenant_id: invitation.tenant_id,
                school_id: invitation.school_id,
              },
              tenant_id: invitation.tenant_id,
            },
          })
          .catch((e) => {
            // R71-12: audit-trail gaps must be visible, not silently dropped.
            this.logger.warn(
              `audit_logs write failed for accepted invitation ${invitation.id}: ${String(e)}`,
            );
          });
      });

      return { success: true };
    } catch (error) {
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
