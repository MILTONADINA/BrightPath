import {
  Injectable,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { OnboardingOtpService } from './onboarding-otp.service';
import { assertInviterCanGrant } from './invitation-role-ceiling';
import { deriveInvitationUsername } from './invitation-username';
import { buildInvitationEmailHtml } from './invitation-email.template';
import { generateInvitationPassword } from './invitation-password';

@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
    private readonly otpService: OnboardingOtpService,
  ) {}

  async createInvitation(
    tenantId: string,
    invitedByUserId: string,
    data: {
      email?: string;
      role: string;
      username?: string;
      display_name?: string;
      temp_password?: string;
      phone?: string;
      channel?: string;
      metadata?: Record<string, unknown>;
      expires_in_hours?: number;
    },
  ) {
    const {
      email,
      role,
      username: providedUsername,
      display_name,
      temp_password,
      channel = 'email',
      expires_in_hours = 168,
    } = data;

    // Email is OPTIONAL: username-only users log in with username + temp
    // password. Only role is mandatory, and a username must be derivable.
    if (!role) {
      throw new BadRequestException('Missing required field: role');
    }

    const lowerEmail = email ? email.toLowerCase() : undefined;

    // R18-11: enforce the role ceiling BEFORE persisting (the controller's
    // @Roles gate only checks who may call, not which role they may grant).
    await assertInviterCanGrant(this.prisma, tenantId, invitedByUserId, role);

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

    // Dedupe pending invites by email when given, else by username.
    const existing = await this.prisma.user_invitations_v2.findFirst({
      where: {
        tenant_id: tenantId,
        status: 'pending',
        ...(lowerEmail ? { email: lowerEmail } : { username }),
      },
    });
    if (existing) {
      throw new ConflictException(
        lowerEmail
          ? 'Invitation already exists for this email'
          : 'Invitation already exists for this username',
      );
    }

    const token =
      randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '');
    const expiresAt = new Date(Date.now() + expires_in_hours * 60 * 60 * 1000);
    const tempPassword = temp_password || generateInvitationPassword();

    const invitation = await this.prisma.user_invitations_v2.create({
      data: {
        email: lowerEmail ?? null,
        role,
        tenant_id: tenantId,
        invited_by: invitedByUserId,
        invitation_token: token,
        username,
        display_name: display_name || username,
        expires_at: expiresAt,
        status: 'pending',
      },
    });

    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ||
      'https://bright-path-ten.vercel.app';
    const invitationUrl = `${frontendUrl}/accept-invitation?token=${token}`;

    let notificationSent = false;
    let notificationError: string | null = null;

    if (!lowerEmail) {
      // Username-only invite — nothing to email; admin shares the link/password.
      notificationError = 'No email provided';
    } else if (channel === 'email') {
      const emailResult = await this.sendInvitationEmail(
        lowerEmail,
        display_name || username,
        role,
        invitationUrl,
        tempPassword,
        expires_in_hours,
      );
      notificationSent = emailResult.success;
      notificationError = emailResult.error ?? null;
    } else {
      notificationError = 'Channel not supported yet';
    }

    return {
      success: true,
      invitation_id: invitation.id,
      invitation_url: invitationUrl,
      expires_at: expiresAt,
      notification_sent: notificationSent,
      notification_error: notificationError,
      // This is the only delivery path for username-only invitation credentials.
      invitation,
      tempPassword,
    };
  }

  private async sendInvitationEmail(
    email: string,
    displayName: string,
    role: string,
    invitationUrl: string,
    tempPassword: string,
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
      tempPassword,
      expiresInHours,
    });

    return this.emailService.sendEmail({
      to: email,
      subject: `Welcome to ${schoolName}!`,
      html,
    });
  }

  // ── Delegated to OnboardingOtpService ──

  sendOtp(identifier: string, ip?: string) {
    return this.otpService.sendOtp(identifier, ip);
  }

  verifyOtp(
    verificationId: string,
    code: string,
    identifier: string,
    ip?: string,
  ) {
    return this.otpService.verifyOtp(verificationId, code, identifier, ip);
  }

  getIncompleteState(userId: string) {
    return this.otpService.getIncompleteState(userId);
  }

  getOnboardingState(userId: string) {
    return this.otpService.getOnboardingState(userId);
  }
}
