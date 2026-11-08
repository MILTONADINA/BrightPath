import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { SmsService } from '../communication/sms/sms.service';
import { createSmsDispatchContext } from '../communication/sms/sms-dispatch-governance.helper';
import { SendOtpDto } from './dto/misc-guardian-verify.dto';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';

/**
 * Delivers a guardian-verification OTP OUT-OF-BAND (email/SMS) to the guardian's
 * contact on file. Extracted from MiscGuardianVerifyService to keep that service
 * under the 200-line limit. The code is NEVER returned to the caller — returning
 * it would defeat the verification (the authenticated caller would then possess
 * the secret meant to prove the guardian controls the phone/email). Mirrors the
 * out-of-band send pattern in OnboardingOtpService.
 */
@Injectable()
export class MiscGuardianOtpDeliveryService {
  static readonly EXPIRY_MINUTES = 10;

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly smsService: SmsService,
  ) {}

  /**
   * Send the OTP to the guardian's contact on file. Prefers the requested
   * channel, then the guardian's preferred_contact_method, then whichever
   * contact is available. Throws when no usable contact exists for any channel —
   * it NEVER echoes the code back to the caller.
   */
  async deliver(
    tenantId: string,
    dto: SendOtpDto,
    code: string,
  ): Promise<void> {
    const guardian = await this.prisma.guardians.findFirst({
      where: { id: dto.parent_id, tenant_id: tenantId },
      select: {
        user_id: true,
        email: true,
        phone_primary: true,
        preferred_contact_method: true,
      },
    });
    if (!guardian) {
      throw new NotFoundException('Guardian not found');
    }
    if (!guardian.user_id) {
      throw new BadRequestException('Guardian has no linked parent profile');
    }

    const email = guardian.email?.trim() || null;
    const phone = guardian.phone_primary?.trim() || null;
    const preferEmail =
      dto.method === 'email' ||
      (dto.method !== 'phone' &&
        guardian.preferred_contact_method?.toLowerCase() === 'email');

    // Prefer email when requested/preferred and on file; otherwise prefer SMS
    // when a phone is on file; fall back to whichever contact exists.
    if (preferEmail && email) {
      await this.requireDelivery(
        tenantId,
        guardian.user_id,
        dto.student_id,
        code,
        await this.sendCodeEmail(email, code),
      );
      return;
    }
    if (phone) {
      await this.requireDelivery(
        tenantId,
        guardian.user_id,
        dto.student_id,
        code,
        await this.sendCodeSms(tenantId, phone, code),
      );
      return;
    }
    if (email) {
      await this.requireDelivery(
        tenantId,
        guardian.user_id,
        dto.student_id,
        code,
        await this.sendCodeEmail(email, code),
      );
      return;
    }
    throw new BadRequestException(
      'No contact on file to deliver the verification code',
    );
  }

  private async sendCodeEmail(to: string, code: string): Promise<boolean> {
    const result = await this.emailService.sendEmail({
      to,
      subject: 'Your verification code',
      html: `<p>Your verification code is: <strong>${code}</strong></p><p>This code expires in ${MiscGuardianOtpDeliveryService.EXPIRY_MINUTES} minutes.</p>`,
    });
    return result.success;
  }

  private async sendCodeSms(
    tenantId: string,
    phone: string,
    code: string,
  ): Promise<boolean> {
    const args: Parameters<SmsService['sendSms']> = [
      [{ phone }],
      `Your verification code is ${code}. It expires in ${MiscGuardianOtpDeliveryService.EXPIRY_MINUTES} minutes.`,
      undefined,
      tenantId,
    ];
    if (!isExplicitDevelopmentOrTest()) {
      args.push(
        createSmsDispatchContext({
          actorId: `otp:guardian:${tenantId}`,
          actorKind: 'otp',
          audience: 'send',
        }),
      );
    }
    const results = await this.smsService.sendSms(...args);
    return results.length > 0 && results.every((result) => result.success);
  }

  private async requireDelivery(
    tenantId: string,
    parentProfileId: string,
    studentId: string,
    code: string,
    delivered: boolean,
  ): Promise<void> {
    if (delivered) return;
    // Clear only the still-current code. A newer resend must survive a late
    // provider failure from the older attempt.
    await this.prisma.parent_verifications.updateMany({
      where: {
        tenant_id: tenantId,
        parent_id: parentProfileId,
        student_id: studentId,
        status: 'pending',
        verification_code: code,
      },
      data: {
        verification_code: null,
        expires_at: null,
        updated_at: new Date(),
      },
    });
    throw new ServiceUnavailableException({
      code: 'GUARDIAN_OTP_DELIVERY_FAILED',
      message: 'The verification code could not be delivered. Please retry.',
    });
  }
}
