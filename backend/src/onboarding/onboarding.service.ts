import { Injectable, BadRequestException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { ConfigService } from '@nestjs/config';
import { OnboardingOtpService } from './onboarding-otp.service';
import type { OnboardingOtpActor } from './onboarding-otp-ownership.helper';
import type { OnboardingListQueryDto } from './dto/list-query.dto';
import type { SessionScope } from './onboarding-state-page.helper';
import { assertInviterCanGrant } from './invitation-role-ceiling';
import { ONBOARDING_INVITATION_AUTHORIZING_ROLES } from './inviter-authorizing-roles';
import { deriveInvitationUsername } from './invitation-username';
import { buildInvitationEmailHtml } from './invitation-email.template';
import { CreateInvitationDto } from './dto/create-invitation.dto';
import { resolveInvitationOrganization } from './onboarding-invitation-organization.guard';
import { persistCustomInvitation } from './onboarding-invitation-persistence.helper';
import { assertCustomInvitationRoleSupported } from './custom-invitation-role.policy';
import { normalizeRole } from '../auth/app-roles';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { admitPortalReturnTarget } from '../common/security-content/return-target.helper';
import { OnboardingInvitationSetupLinkIssuer } from './onboarding-invitation-setup-link.helper';
import {
  INVITATION_EXPIRY_HOURS,
  INVITATION_EXPIRY_MS,
  hashInvitationToken,
  issueInvitationToken,
} from './invitation-token.helper';

@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
    private readonly otpService: OnboardingOtpService,
    private readonly redirects: RedirectAllowlistService,
    @Optional()
    private readonly setupLinks?: OnboardingInvitationSetupLinkIssuer,
  ) {}

  async createInvitation(
    tenantId: string,
    invitedByUserId: string,
    data: CreateInvitationDto,
  ) {
    const {
      email,
      role,
      username: providedUsername,
      display_name,
      phone,
    } = data;

    if (!email?.trim()) {
      throw new BadRequestException('Missing required field: email');
    }
    if (!role) {
      throw new BadRequestException('Missing required field: role');
    }

    const lowerEmail = email.trim().toLowerCase();

    const normalizedRole = normalizeRole(role);
    if (!normalizedRole) {
      throw new BadRequestException(`Unknown role: ${role}`);
    }
    const organizationId = await resolveInvitationOrganization(
      this.prisma,
      tenantId,
      invitedByUserId,
      normalizedRole,
    );
    // R18-11 / INV-TENANCY-002: enforce the ceiling in the exact school where
    // the invitation will grant authority. Governance grants resolve to null
    // and therefore require a genuinely tenant-wide inviter row.
    await assertInviterCanGrant(
      this.prisma,
      tenantId,
      invitedByUserId,
      normalizedRole,
      organizationId,
      ONBOARDING_INVITATION_AUTHORIZING_ROLES,
    );
    // The hierarchy check runs before the product-surface check so an actor
    // cannot probe unsupported high-authority roles without first satisfying
    // the same ceiling that every grant path enforces.
    assertCustomInvitationRoleSupported(normalizedRole);

    const username = deriveInvitationUsername(
      providedUsername,
      display_name,
      lowerEmail,
    );
    if (!username) {
      throw new BadRequestException(
        'Provide a username, display name, or email for the invitation',
      );
    }

    // Feature 79 FR-008: admit the invitation return target BEFORE any write,
    // so a refused target (REDIRECT_NOT_ALLOWED) leaves no orphan invitation.
    const acceptBase = await admitPortalReturnTarget(
      this.redirects,
      this.configService.get<string>('FRONTEND_URL') ||
        'https://bright-path-ten.vercel.app',
      '/accept',
    );
    const token = issueInvitationToken();
    const expiresAt = new Date(Date.now() + INVITATION_EXPIRY_MS);

    const invitation = await persistCustomInvitation(this.prisma, {
      tenantId,
      invitedByUserId,
      organizationId,
      email: lowerEmail,
      phone,
      role: normalizedRole,
      username,
      displayName: display_name || username,
      tokenHash: hashInvitationToken(token),
      expiresAt,
    });
    // FR-003: single-use setup link instead of a browser-created password.
    await this.setupLinks?.issueForInvitation({
      tenantId,
      email: lowerEmail,
      actorUserId: invitedByUserId,
    });

    // Feature 96 O-96-3: the token travels in the fragment (/accept#t=), never
    // a query string; the base is still admitted by the redirect allowlist.
    const invitationUrl = `${acceptBase}#t=${token}`;

    const emailResult = await this.sendInvitationEmail(
      lowerEmail,
      display_name || username,
      normalizedRole,
      invitationUrl,
      INVITATION_EXPIRY_HOURS,
    );

    return {
      success: true,
      invitation_id: invitation.id,
      recipient_email: lowerEmail,
      expires_at: expiresAt,
      notification_sent: emailResult.success,
      notification_error: emailResult.error ?? null,
    };
  }

  private async sendInvitationEmail(
    email: string,
    displayName: string,
    role: string,
    invitationUrl: string,
    expiresInHours: number,
  ) {
    const schoolName =
      this.configService.get<string>('SCHOOL_NAME') || 'BrightPath';

    const html = buildInvitationEmailHtml({
      schoolName,
      displayName,
      email,
      role,
      invitationUrl,
      expiresInHours,
    });

    return this.emailService.sendEmail({
      to: email,
      subject: `Welcome to ${schoolName}!`,
      html,
    });
  }

  // ── Delegated to OnboardingOtpService ──

  sendOtp(identifier: string, actor?: OnboardingOtpActor) {
    return this.otpService.sendOtp(identifier, actor);
  }

  verifyOtp(
    verificationId: string,
    code: string,
    identifier: string,
    actor?: OnboardingOtpActor,
  ) {
    return this.otpService.verifyOtp(verificationId, code, identifier, actor);
  }

  getIncompleteState(scope: SessionScope) {
    return this.otpService.getIncompleteState(scope);
  }

  getOnboardingState(scope: SessionScope, query?: OnboardingListQueryDto) {
    return this.otpService.getOnboardingState(scope, query);
  }
}
