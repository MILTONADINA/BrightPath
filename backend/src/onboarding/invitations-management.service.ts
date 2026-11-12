import { Injectable, ForbiddenException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { escapeHtml } from '../common/escape-html';
import {
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { APP_ROLES } from '../auth/app-roles';
import {
  cancelPendingInvitation,
  rotatePendingInvitationForResend,
} from './invitation-resend.guard';
import type { OnboardingListQueryDto } from './dto/list-query.dto';
import { findInvitationPage } from './invitations-list-page.helper';
import {
  INVITATION_EXPIRY_HOURS,
  INVITATION_EXPIRY_MS,
  hashInvitationToken,
  issueInvitationToken,
} from './invitation-token.helper';
import { OnboardingInvitationSetupLinkIssuer } from './onboarding-invitation-setup-link.helper';

/** Capability rows that authorize the invitation-management routes. */
const INVITATION_MANAGEMENT_ROLES = [
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.OWNER,
];

/**
 * Tenant-scoped invitation listing + resend for the staff-management UI.
 *
 * Backed by public.user_invitations_v2. The caller's JWT tenant is the only
 * tenant ever read or written, so an admin can never list or resend another
 * tenant's invitations by guessing an id.
 */
@Injectable()
export class InvitationsManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
    @Optional() private readonly setupLinks?: OnboardingInvitationSetupLinkIssuer,
  ) {}

  private assertTenant(tenantId?: string): string {
    if (!tenantId) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return tenantId;
  }

  /**
   * List invitations for the caller's tenant, optionally filtered by status.
   * INV-TENANCY-002: a school-scoped actor sees only invitations filed under a
   * school their own capability row (ADMIN/PRINCIPAL/OWNER) covers. Resend and
   * cancel apply the same school check, so a listed row is always actionable.
   */
  async list(
    tenantId: string | undefined,
    status?: string,
    actorUserId?: string,
    query: OnboardingListQueryDto = {},
  ) {
    const tenant = this.assertTenant(tenantId);
    if (!actorUserId) {
      throw new ForbiddenException(
        'Cannot resolve the caller organization scope',
      );
    }
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenant,
      actorUserId,
      INVITATION_MANAGEMENT_ROLES,
    );
    return findInvitationPage(
      this.prisma,
      {
        tenant_id: tenant,
        ...requiredOrganizationRecordScopeWhere(scope),
        ...(status ? { status } : {}),
      },
      query,
    );
  }

  /**
   * Re-issue an invitation: rotate the stored digest, set a fresh 72-hour
   * expiry, and email the new token. The previously delivered link stops
   * matching. Tenant-scoped.
   */
  async resend(id: string, tenantId: string | undefined, actorUserId?: string) {
    const tenant = this.assertTenant(tenantId);
    const token = issueInvitationToken();
    const expiresAt = new Date(Date.now() + INVITATION_EXPIRY_MS);
    const invitation = await rotatePendingInvitationForResend(
      this.prisma,
      id,
      tenant,
      actorUserId,
      expiresAt,
      hashInvitationToken(token),
    );
    const result = await this.sendResendEmail(
      invitation.email,
      invitation.displayName,
      invitation.role,
      token,
    );
    // FR-003: the reissued invitee gets a fresh single-use setup link instead
    // of a browser-created provider password. Absent wiring is fail-closed.
    if (this.setupLinks && invitation.email) {
      await this.setupLinks.issueForInvitation({
        tenantId: tenant,
        email: invitation.email,
        actorUserId,
      });
    }
    const error =
      result.error ??
      (result.success ? null : 'Invitation email was not delivered');
    return {
      success: result.success,
      invitation_id: invitation.id,
      expires_at: expiresAt,
      notification_sent: result.success,
      notification_error: error,
      ...(error ? { error } : {}),
    };
  }

  /**
   * Cancel an invitation: soft-cancel by flipping status to 'cancelled'. Only
   * invitations in the caller's tenant can be cancelled, so an admin can never
   * cancel another tenant's invitation by guessing an id. The current actor
   * must also retain authority to grant the invitation's stored role.
   */
  async cancelInvitation(
    id: string,
    tenantId: string | undefined,
    actorUserId?: string,
  ) {
    const tenant = this.assertTenant(tenantId);
    const invitationId = await cancelPendingInvitation(
      this.prisma,
      id,
      tenant,
      actorUserId,
    );
    return { success: true, invitation_id: invitationId };
  }

  private sendResendEmail(
    email: string,
    displayName: string,
    role: string,
    token: string,
  ) {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ||
      'https://bright-path-ten.vercel.app';
    const schoolName =
      this.configService.get<string>('SCHOOL_NAME') || 'BrightPath';
    const invitationUrl = `${frontendUrl}/accept-invitation?token=${token}`;

    // display_name and role are client-controlled — escape before interpolating
    // into HTML to prevent stored/reflected HTML injection in the email body.
    const html = `
      <p>Hello ${escapeHtml(displayName ?? '')},</p>
      <p>Your invitation to join <strong>${escapeHtml(schoolName)}</strong> as a
      <strong>${escapeHtml(role ?? '')}</strong> has been resent.</p>
      <p><a href="${invitationUrl}">Accept your invitation</a></p>
      <p>This invitation expires in ${INVITATION_EXPIRY_HOURS} hours.</p>
    `;

    return this.emailService.sendEmail({
      to: email,
      subject: `Your ${schoolName} invitation (resent)`,
      html,
    });
  }
}
