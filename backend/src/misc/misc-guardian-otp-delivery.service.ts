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
import type { EmailEffectContext } from '../communication/email/email-effect-delivery.helper';
import { SendOtpDto } from './dto/misc-guardian-verify.dto';
import { isExplicitDevelopmentOrTest } from '../common/runtime-environment';
import {
  type GuardianOtpIssuance,
  classifyGuardianOtpEmailResult,
  guardianOtpEmailEffect,
} from './misc-guardian-otp-effect.helper';
import { settleGuardianOtpDelivery } from './misc-guardian-otp-credential.helper';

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
   * contact is available. The guardian/student link, the linked parent
   * profile and its stored contact are re-read here, and both email branches
   * send under the same tenant effect context derived from `issuance`.
   * Throws when no usable contact exists for any channel — it NEVER echoes
   * the code back to the caller.
   */
  async deliver(
    tenantId: string,
    dto: SendOtpDto,
    code: string,
    issuance: GuardianOtpIssuance,
  ): Promise<void> {
    const link = await this.prisma.student_guardians.findFirst({
      where: {
        tenant_id: tenantId,
        student_id: dto.student_id,
        guardians: { is: { id: dto.parent_id, tenant_id: tenantId } },
      },
      select: {
        guardians: {
          select: {
            user_id: true,
            email: true,
            phone_primary: true,
            preferred_contact_method: true,
          },
        },
      },
    });
    const guardian = link?.guardians;
    if (!guardian) {
      throw new NotFoundException('Guardian not found');
    }
    if (!guardian.user_id) {
      throw new BadRequestException('Guardian has no linked parent profile');
    }
    // The persisted verification must belong to this exact guardian profile;
    // a route/record mismatch never becomes delivery authority.
    if (guardian.user_id !== issuance.parentProfileId) {
      throw new NotFoundException('Guardian not found');
    }

    const email = guardian.email?.trim() || null;
    const phone = guardian.phone_primary?.trim() || null;
    const preferEmail =
      dto.method === 'email' ||
      (dto.method !== 'phone' &&
        guardian.preferred_contact_method?.toLowerCase() === 'email');
    const effect = guardianOtpEmailEffect({ ...issuance, tenantId });

    // Prefer email when requested/preferred and on file; otherwise prefer SMS
    // when a phone is on file; fall back to whichever contact exists.
    if (preferEmail && email) {
      await this.deliverByEmail(dto, code, email, issuance, effect);
      return;
    }
    if (phone) {
      await this.deliverBySms(dto, code, phone, issuance);
      return;
    }
    if (email) {
      await this.deliverByEmail(dto, code, email, issuance, effect);
      return;
    }
    throw new BadRequestException(
      'No contact on file to deliver the verification code',
    );
  }

  private async deliverByEmail(
    dto: SendOtpDto,
    code: string,
    to: string,
    issuance: GuardianOtpIssuance,
    effect: EmailEffectContext | null,
  ): Promise<void> {
    if (!effect) {
      // Missing tenant/school/actor/intent scope: refuse BEFORE any provider
      // I/O. Nothing was sent, so the caller may retry after the cooldown.
      throw new ServiceUnavailableException({
        code: 'GUARDIAN_OTP_EFFECT_SCOPE_MISSING',
        message: 'The verification code could not be delivered. Please retry.',
      });
    }
    const result = await this.emailService.sendEmail(
      {
        to,
        subject: 'Your verification code',
        html: `<p>Your verification code is: <strong>${code}</strong></p><p>This code expires in ${MiscGuardianOtpDeliveryService.EXPIRY_MINUTES} minutes.</p>`,
      },
      effect,
    );
    await settleGuardianOtpDelivery(
      this.prisma,
      issuance.tenantId,
      issuance.parentProfileId,
      dto.student_id,
      code,
      classifyGuardianOtpEmailResult(result),
    );
  }

  private async deliverBySms(
    dto: SendOtpDto,
    code: string,
    phone: string,
    issuance: GuardianOtpIssuance,
  ): Promise<void> {
    const tenantId = issuance.tenantId;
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
    const delivered =
      results.length > 0 && results.every((result) => result.success);
    await settleGuardianOtpDelivery(
      this.prisma,
      tenantId,
      issuance.parentProfileId,
      dto.student_id,
      code,
      delivered ? 'delivered' : 'not-delivered',
    );
  }
}
