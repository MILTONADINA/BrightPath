import {
  Injectable,
  Logger,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
// Prisma import removed - not used after metadata support dropped
import { EmailService } from '../communication/email/email.service';
import { ConfigService } from '@nestjs/config';
import { randomUUID, randomInt } from 'crypto';

@Injectable()
export class OnboardingService {
  private readonly logger = new Logger(OnboardingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
  ) {}

  async createInvitation(
    tenantId: string,
    invitedByUserId: string,
    data: {
      email: string;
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
      display_name,
      temp_password,
      phone: _phone,
      channel = 'email',
      metadata: _metadata,
      expires_in_hours = 168,
    } = data;

    if (!email || !role) {
      throw new BadRequestException('Missing required fields: email, role');
    }

    const lowerEmail = email.toLowerCase();

    // Check for existing pending invitation
    const existing = await this.prisma.user_invitations_v2.findFirst({
      where: {
        email: lowerEmail,
        tenant_id: tenantId,
        status: 'pending',
      },
    });

    if (existing) {
      throw new ConflictException('Invitation already exists for this email');
    }

    // Generate invitation token
    const token =
      randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '');
    const expiresAt = new Date(Date.now() + expires_in_hours * 60 * 60 * 1000);

    // Create invitation in v2 table (matches controller lookup)
    const username = display_name
      ? display_name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '')
      : lowerEmail.split('@')[0];
    const invitation = await this.prisma.user_invitations_v2.create({
      data: {
        email: lowerEmail,
        role,
        tenant_id: tenantId,
        invited_by: invitedByUserId,
        invitation_token: token,
        username: username,
        display_name: display_name || lowerEmail.split('@')[0],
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

    if (channel === 'email') {
      const emailResult = await this.sendInvitationEmail(
        email,
        display_name || email.split('@')[0],
        role,
        invitationUrl,
        temp_password || 'Please contact admin',
        expires_in_hours,
      );
      notificationSent = emailResult.success;
      notificationError = emailResult.error ?? null;
    } else {
      // SMS/WhatsApp logic unimplemented in EmailService wrapper
      notificationError = 'Channel not supported yet';
    }

    return {
      success: true,
      invitation_id: invitation.id,
      invitation_url: invitationUrl,
      expires_at: expiresAt,
      notification_sent: notificationSent,
      notification_error: notificationError,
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

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0;">Welcome to ${schoolName}!</h1>
          </div>
          
          <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
            <p style="font-size: 16px;">Hello ${displayName},</p>
            
            <p style="font-size: 16px;">You've been invited to join <strong>${schoolName}</strong> as a <strong>${role}</strong>.</p>
            
            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
              <h3 style="margin-top: 0; color: #667eea;">Your Login Credentials</h3>
              <p style="margin: 10px 0;"><strong>Email:</strong> ${email}</p>
              <p style="margin: 10px 0;"><strong>Temporary Password:</strong> <code style="background: #f0f0f0; padding: 4px 8px; border-radius: 4px; font-size: 14px;">${tempPassword}</code></p>
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${invitationUrl}" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-size: 16px; font-weight: bold; display: inline-block;">Accept Invitation</a>
            </div>
            
            <p style="font-size: 14px; color: #666;">This invitation expires in ${expiresInHours} hours.</p>
            
            <p style="font-size: 14px; color: #666; margin-top: 30px;">
              <strong>Important:</strong> Please change your password after your first login for security.
            </p>
          </div>
          
          <div style="text-align: center; margin-top: 20px; padding: 20px; font-size: 12px; color: #999;">
            <p>If you didn't expect this invitation, please ignore this email.</p>
            <p>&copy; ${new Date().getFullYear()} ${schoolName}. All rights reserved.</p>
          </div>
        </body>
      </html>
    `;

    return this.emailService.sendEmail({
      to: email,
      subject: `Welcome to ${schoolName}!`,
      html,
    });
  }
  async sendOtp(
    identifier: string,
  ): Promise<{ success: boolean; verificationId?: string; error?: string }> {
    const code = randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    try {
      const dbCode = await this.prisma.verification_codes.create({
        data: {
          identifier,
          code,
          expires_at: expiresAt,
        },
      });

      // Send email if identifier is email
      if (identifier.includes('@')) {
        await this.emailService.sendEmail({
          to: identifier,
          subject: 'Your Verification Code',
          html: `<p>Your verification code is: <strong>${code}</strong></p><p>This code expires in 15 minutes.</p>`,
        });
      }

      return { success: true, verificationId: dbCode.id };
    } catch (e) {
      this.logger.error('Failed to send OTP', e);
      return { success: false, error: 'Failed to send OTP' };
    }
  }

  async verifyOtp(
    verificationId: string,
    code: string,
    identifier: string,
  ): Promise<{ success: boolean; error?: string }> {
    const record = await this.prisma.verification_codes.findUnique({
      where: { id: verificationId },
    });

    if (!record) return { success: false, error: 'Invalid verification ID' };
    if (record.identifier !== identifier)
      return { success: false, error: 'Identifier mismatch' };
    if (record.verified) return { success: true }; // Already verified
    if (record.expires_at < new Date())
      return { success: false, error: 'Code expired' };
    if (record.code !== code) return { success: false, error: 'Invalid code' };

    // Mark as verified
    await this.prisma.verification_codes.update({
      where: { id: verificationId },
      data: { verified: true },
    });

    return { success: true };
  }

  /**
   * Get incomplete onboarding state for a user.
   * Returns the first incomplete onboarding record or null.
   * Used by SetupRequired page to determine if the user should resume onboarding.
   */
  async getIncompleteState(userId: string) {
    const state = await this.prisma.onboarding_state.findFirst({
      where: {
        user_id: userId,
        completed_at: null, // Not yet completed
      },
      orderBy: { created_at: 'desc' },
    });

    return state || null;
  }

  /**
   * Get all onboarding state records for a user.
   * Used by the onboarding wizard to check current progress.
   */
  async getOnboardingState(userId: string) {
    return this.prisma.onboarding_state.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }
}
