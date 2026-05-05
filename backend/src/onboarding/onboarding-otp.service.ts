import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { randomInt } from 'crypto';

/**
 * OnboardingOtpService — OTP + state methods split from OnboardingService.
 */
@Injectable()
export class OnboardingOtpService {
  private readonly logger = new Logger(OnboardingOtpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  async sendOtp(
    identifier: string,
  ): Promise<{ success: boolean; verificationId?: string; error?: string }> {
    const code = randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    try {
      const dbCode = await this.prisma.verification_codes.create({
        data: { identifier, code, expires_at: expiresAt },
      });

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
    if (record.verified) return { success: true };
    if (record.expires_at < new Date())
      return { success: false, error: 'Code expired' };
    if (record.code !== code) return { success: false, error: 'Invalid code' };

    await this.prisma.verification_codes.update({
      where: { id: verificationId },
      data: { verified: true },
    });

    return { success: true };
  }

  async getIncompleteState(userId: string) {
    const state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, completed_at: null },
      orderBy: { created_at: 'desc' },
    });
    return state || null;
  }

  async getOnboardingState(userId: string) {
    return this.prisma.onboarding_state.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }
}
