import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { enforceGuardianOtpCooldown } from './misc-guardian-otp-cooldown.helper';
import { RateLimitService } from '../cache/rate-limit.service';
import { MiscGuardianOtpDeliveryService } from './misc-guardian-otp-delivery.service';
import {
  CreateParentVerificationDto,
  SendOtpDto,
  ValidateOtpDto,
} from './dto/misc-guardian-verify.dto';
import { resolveGuardianProfileId } from './misc-guardian-parent-key.helper';
import { createOrResetGuardianVerification } from './misc-guardian-verification-create.helper';
import { authorizeGuardianVerificationStudent } from './misc-guardian-verification-scope.helper';
import { persistGuardianOtpIssuance } from './misc-guardian-otp-issuance.helper';

/**
 * Links a guardian to a student via OTP (parent_verifications).
 * Tenant is resolved from the caller's profile.
 */
@Injectable()
export class MiscGuardianVerifyService {
  // Postgres-backed brute-force lockout: 5 attempts per pending verification.
  private static readonly VERIFY_MAX_ATTEMPTS = 5;
  private static readonly VERIFY_WINDOW_SEC = 15 * 60;

  private static readonly EXPIRY_MINUTES =
    MiscGuardianOtpDeliveryService.EXPIRY_MINUTES;

  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimit: RateLimitService,
    private readonly delivery: MiscGuardianOtpDeliveryService,
  ) {}

  /** Create (or reset) a pending verification linking parent to student. */
  async createVerification(userId: string, dto: CreateParentVerificationDto) {
    const { tenantId, organizationId } =
      await authorizeGuardianVerificationStudent(
        this.prisma,
        userId,
        dto.student_id,
      );
    const parentProfileId = await resolveGuardianProfileId(
      this.prisma,
      tenantId,
      dto.parent_id,
    );
    return createOrResetGuardianVerification(
      this.prisma,
      tenantId,
      parentProfileId,
      dto.student_id,
      organizationId,
    );
  }

  /**
   * Generate a 6-digit OTP for the parent's pending verification(s) and deliver
   * it OUT-OF-BAND (email/SMS) to the guardian on file. The code is NEVER
   * returned to the caller — returning it would defeat the verification, since
   * the authenticated caller would then possess the secret meant to prove the
   * guardian controls the phone/email (mirrors OnboardingOtpService).
   */
  async sendOtp(userId: string, dto: SendOtpDto): Promise<{ success: true }> {
    const { tenantId, organizationId } =
      await authorizeGuardianVerificationStudent(
        this.prisma,
        userId,
        dto.student_id,
      );
    const parentProfileId = await resolveGuardianProfileId(
      this.prisma,
      tenantId,
      dto.parent_id,
    );
    // 60s resend cooldown (429) — each send is a REAL SMS/email (anti-bomb).
    await enforceGuardianOtpCooldown(
      this.prisma,
      tenantId,
      parentProfileId,
      dto.student_id,
    );
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const issuedAt = new Date();
    const expiresAt = new Date(
      issuedAt.getTime() + MiscGuardianVerifyService.EXPIRY_MINUTES * 60 * 1000,
    );
    // Persist this generation; its durable row id and stamp anchor the intent.
    const verificationId = await persistGuardianOtpIssuance(
      this.prisma,
      tenantId,
      parentProfileId,
      dto.student_id,
      code,
      issuedAt,
      expiresAt,
    );
    // Deliver OUT-OF-BAND only; the code is never returned to the caller.
    await this.delivery.deliver(tenantId, dto, code, {
      tenantId,
      organizationId,
      actorId: userId,
      parentProfileId,
      studentId: dto.student_id,
      verificationId,
      issuedAt,
    });
    return { success: true };
  }

  /** Validate the OTP and mark the verification as verified. */
  async validateOtp(userId: string, dto: ValidateOtpDto) {
    const { tenantId } = await authorizeGuardianVerificationStudent(
      this.prisma,
      userId,
      dto.student_id,
    );
    const parentProfileId = await resolveGuardianProfileId(
      this.prisma,
      tenantId,
      dto.parent_id,
    );
    const record = await this.prisma.parent_verifications.findFirst({
      where: {
        tenant_id: tenantId,
        parent_id: parentProfileId,
        student_id: dto.student_id,
        status: 'pending',
      },
      orderBy: { created_at: 'desc' },
    });
    if (!record) {
      throw new NotFoundException('No pending verification for this parent');
    }
    // Brute-force lockout BEFORE comparing the code, keyed on the server-
    // resolved record id (not the client parent_id) so the cap can't be reset
    // by varying the request. Counts every attempt; throws once exceeded.
    const attempt = await this.rateLimit.check(
      `guardian-otp-verify:${record.id}`,
      MiscGuardianVerifyService.VERIFY_MAX_ATTEMPTS,
      MiscGuardianVerifyService.VERIFY_WINDOW_SEC,
    );
    if (!attempt.allowed) {
      throw new BadRequestException(
        'Too many attempts. Please request a new code.',
      );
    }
    if (!record.verification_code || record.verification_code !== dto.code) {
      throw new BadRequestException('Invalid verification code');
    }
    if (record.expires_at && record.expires_at.getTime() < Date.now()) {
      await this.prisma.parent_verifications.updateMany({
        where: {
          id: record.id,
          tenant_id: tenantId,
          parent_id: parentProfileId,
          student_id: dto.student_id,
          status: 'pending',
        },
        data: { status: 'expired', updated_at: new Date() },
      });
      throw new BadRequestException('Verification code has expired');
    }
    const verifiedAt = new Date();
    const consumed = await this.prisma.parent_verifications.updateMany({
      where: {
        id: record.id,
        tenant_id: tenantId,
        parent_id: parentProfileId,
        student_id: dto.student_id,
        status: 'pending',
        verification_code: dto.code,
      },
      data: {
        status: 'verified',
        verified_at: verifiedAt,
        // Consume the code so it can't be replayed on this row.
        verification_code: null,
        expires_at: null,
        updated_at: verifiedAt,
      },
    });
    if (consumed.count !== 1) {
      throw new BadRequestException('Invalid verification code');
    }
    return {
      id: record.id,
      code: dto.code,
      expires_at: null,
      used: true,
      verification_method: 'phone' as const,
      created_at: record.created_at?.toISOString() ?? verifiedAt.toISOString(),
    };
  }
}
