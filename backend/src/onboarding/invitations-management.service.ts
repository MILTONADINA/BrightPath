import { Injectable, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { escapeHtml } from '../common/escape-html';
import { USER_INVITATIONS_V2_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import {
  cancelPendingInvitation,
  rotatePendingInvitationForResend,
} from './invitation-resend.guard';
import {
  INVITATION_EXPIRY_HOURS,
  INVITATION_EXPIRY_MS,
  hashInvitationToken,
  issueInvitationToken,
} from './invitation-token.helper';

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
  ) {}

  private assertTenant(tenantId?: string): string {
    if (!tenantId) {
      throw new ForbiddenException('User not associated with a tenant');
    }
    return tenantId;
  }

  /** List invitations for the caller's tenant, optionally filtered by status. */
  async list(tenantId: string | undefined, status?: string) {
    const tenant = this.assertTenant(tenantId);
    return this.prisma.user_invitations_v2.findMany({
      where: { tenant_id: tenant, ...(status ? { status } : {}) },
      omit: {
        ...USER_INVITATIONS_V2_UNAPPLIED_OMIT,
        invitation_token: true,
      }, // SEC R65: never surface the acceptance credential
      orderBy: { created_at: 'desc' },
      take: 100,
    });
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
