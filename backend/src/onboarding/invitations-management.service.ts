import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { escapeHtml } from '../common/escape-html';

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

  /**
   * Create (or upsert) a profile row during invitation acceptance.
   *
   * The portal posts the new user's profile fields after they sign up via the
   * invitation link, always with a freshly generated id (create path).
   * tenant_id is forced to the caller's JWT tenant.
   *
   * SECURITY: the upsert is keyed by a client-supplied `id`. The endpoint is
   * @SkipRoles (any authed user), so we require `data.id` to equal the caller's
   * JWT subject — the invitation flow only ever creates the caller's own
   * profile. This blocks same-tenant cross-user tamper and cross-tenant
   * takeover. The cross-tenant guard below stays as defense-in-depth.
   */
  async createInvitationProfile(
    tenantId: string | undefined,
    callerSub: string | undefined,
    data: {
      id: string;
      school_id?: string;
      full_name: string;
      email: string;
      phone?: string | null;
      gender?: string | null;
    },
  ) {
    const tenant = this.assertTenant(tenantId);
    if (!callerSub || data.id !== callerSub) {
      throw new ForbiddenException('You may only create your own profile');
    }
    const existing = await this.prisma.profiles.findUnique({
      where: { id: data.id },
      select: { tenant_id: true },
    });
    if (existing && existing.tenant_id !== tenant) {
      throw new ForbiddenException('Profile belongs to another tenant');
    }
    // school_id and organization_id both derive from the client-supplied
    // data.school_id (a cross-tenant FK to organizations); reject a foreign org.
    await assertOrganizationInTenant(this.prisma, tenant, data.school_id);
    const profileData = {
      tenant_id: tenant,
      school_id: data.school_id ?? null,
      organization_id: data.school_id ?? null,
      full_name: data.full_name,
      email: data.email,
      phone: data.phone ?? null,
      gender: data.gender ?? null,
    };
    return this.prisma.profiles.upsert({
      where: { id: data.id },
      update: profileData,
      create: { id: data.id, ...profileData },
    });
  }

  /** List invitations for the caller's tenant, optionally filtered by status. */
  async list(tenantId: string | undefined, status?: string) {
    const tenant = this.assertTenant(tenantId);
    return this.prisma.user_invitations_v2.findMany({
      where: { tenant_id: tenant, ...(status ? { status } : {}) },
      omit: { invitation_token: true }, // SEC R65: never surface the acceptance credential
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  /**
   * Resend an invitation: rotate the token, extend expiry 7 days, re-send email.
   * Tenant-scoped.
   */
  async resend(id: string, tenantId: string | undefined) {
    const tenant = this.assertTenant(tenantId);
    const invitation = await this.prisma.user_invitations_v2.findFirst({
      where: { id, tenant_id: tenant },
    });
    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    const token =
      randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const updated = await this.prisma.user_invitations_v2.update({
      where: { id: invitation.id },
      data: {
        invitation_token: token,
        expires_at: expiresAt,
        status: 'pending',
        accepted_at: null,
        updated_at: new Date(),
      },
    });

    // Username-only invites (no email) have nothing to resend by email — the
    // token/link is refreshed and shared out-of-band by the admin.
    const result = updated.email
      ? await this.sendResendEmail(
          updated.email,
          updated.display_name,
          updated.role,
          token,
        )
      : { success: false, error: 'No email on this invitation' };

    return {
      success: true,
      invitation_id: updated.id,
      expires_at: expiresAt,
      notification_sent: result.success,
      notification_error: result.error ?? null,
    };
  }

  /**
   * Cancel an invitation: soft-cancel by flipping status to 'cancelled'. Only
   * invitations in the caller's tenant can be cancelled, so an admin can never
   * cancel another tenant's invitation by guessing an id.
   */
  async cancelInvitation(id: string, tenantId: string | undefined) {
    const tenant = this.assertTenant(tenantId);
    const invitation = await this.prisma.user_invitations_v2.findFirst({
      where: { id, tenant_id: tenant },
    });
    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }

    await this.prisma.user_invitations_v2.update({
      where: { id: invitation.id },
      data: { status: 'cancelled', updated_at: new Date() },
    });

    return { success: true, invitation_id: invitation.id };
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
      <p>This invitation expires in 7 days.</p>
    `;

    return this.emailService.sendEmail({
      to: email,
      subject: `Your ${schoolName} invitation (resent)`,
      html,
    });
  }
}
