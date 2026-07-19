import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { enforceGuardianOtpCooldown } from './misc-guardian-otp-cooldown.helper';
import { RateLimitService } from '../cache/rate-limit.service';
import { MiscGuardianOtpDeliveryService } from './misc-guardian-otp-delivery.service';
import { assertStudentInTenant } from '../counseling/counseling.helpers';
import {
  CreateParentVerificationDto,
  SendOtpDto,
  ValidateOtpDto,
} from './dto/misc-guardian-verify.dto';

/**
 * Links a guardian to a student via OTP (parent_verifications).
 * Tenant is resolved from the caller's profile.
 */
@Injectable()
export class MiscGuardianVerifyService {
  // Brute-force lockout on the 6-digit OTP (mirrors the sibling OTP services:
  // OnboardingOtpService / MiscAuthOtpChallengeService) — 5 verify attempts per
  // pending verification id within a 15-minute window, Postgres-backed so it
  // holds across serverless instances.
  private static readonly VERIFY_MAX_ATTEMPTS = 5;
  private static readonly VERIFY_WINDOW_SEC = 15 * 60;

  // OTP expiry window (kept in sync with the out-of-band delivery help-text).
  private static readonly EXPIRY_MINUTES =
    MiscGuardianOtpDeliveryService.EXPIRY_MINUTES;

  constructor(
    private readonly prisma: PrismaService,
    private readonly rateLimit: RateLimitService,
    private readonly delivery: MiscGuardianOtpDeliveryService,
  ) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  /** Create (or reset) a pending verification linking parent to student. */
  async createVerification(userId: string, dto: CreateParentVerificationDto) {
    const tenantId = await this.resolveTenant(userId);
    // Cross-tenant FK guard: the body student_id is client-supplied and Prisma
    // bypasses RLS, so confirm it belongs to the caller's tenant before linking a
    // parent to it (404 on miss) — otherwise a foreign student could be linked.
    await assertStudentInTenant(this.prisma, tenantId, dto.student_id);
    // Symmetric cross-tenant FK guard for the client-supplied parent_id. It is
    // an FK to the tenant-scoped `guardians` table (there is no `parents` model)
    // and Prisma bypasses RLS, so confirm the guardian belongs to the caller's
    // tenant before linking — otherwise a foreign guardian could be stamped onto
    // a verification (uniform 404 for missing/foreign — no existence oracle).
    const guardian = await this.prisma.guardians.findFirst({
      where: { id: dto.parent_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!guardian) {
      throw new NotFoundException('Guardian not found');
    }
    const existing = await this.prisma.parent_verifications.findFirst({
      where: {
        tenant_id: tenantId,
        parent_id: dto.parent_id,
        student_id: dto.student_id,
      },
      select: { id: true },
    });
    if (existing) {
      return this.prisma.parent_verifications.update({
        where: { id: existing.id },
        // Clear any prior code/expiry on reset — a stale (consumed/superseded)
        // OTP left on the row would otherwise be re-accepted (OTP replay).
        data: {
          status: 'pending',
          verified_at: null,
          verification_code: null,
          expires_at: null,
          updated_at: new Date(),
        },
      });
    }
    return this.prisma.parent_verifications.create({
      data: {
        tenant_id: tenantId,
        parent_id: dto.parent_id,
        student_id: dto.student_id,
        status: 'pending',
      },
    });
  }

  /**
   * Generate a 6-digit OTP for the parent's pending verification(s) and deliver
   * it OUT-OF-BAND (email/SMS) to the guardian on file. The code is NEVER
   * returned to the caller — returning it would defeat the verification, since
   * the authenticated caller would then possess the secret meant to prove the
   * guardian controls the phone/email (mirrors OnboardingOtpService).
   */
  async sendOtp(userId: string, dto: SendOtpDto): Promise<{ success: true }> {
    const tenantId = await this.resolveTenant(userId);
    // 60s resend cooldown (429) — each send is a REAL SMS/email (anti-bomb).
    await enforceGuardianOtpCooldown(this.prisma, tenantId, dto.parent_id);
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const expiresAt = new Date(
      Date.now() + MiscGuardianVerifyService.EXPIRY_MINUTES * 60 * 1000,
    );

    const updated = await this.prisma.parent_verifications.updateMany({
      where: {
        tenant_id: tenantId,
        parent_id: dto.parent_id,
        status: 'pending',
      },
      data: {
        verification_code: code,
        expires_at: expiresAt,
        updated_at: new Date(),
      },
    });
    if (updated.count === 0) {
      throw new NotFoundException('No pending verification for this parent');
    }

    // Deliver OUT-OF-BAND only; the code is never returned to the caller.
    await this.delivery.deliver(tenantId, dto, code);
    return { success: true };
  }

  /** Validate the OTP and mark the verification as verified. */
  async validateOtp(userId: string, dto: ValidateOtpDto) {
    const tenantId = await this.resolveTenant(userId);
    const record = await this.prisma.parent_verifications.findFirst({
      where: {
        tenant_id: tenantId,
        parent_id: dto.parent_id,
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
      await this.prisma.parent_verifications.update({
        where: { id: record.id },
        data: { status: 'expired', updated_at: new Date() },
      });
      throw new BadRequestException('Verification code has expired');
    }
    const verifiedAt = new Date();
    const verified = await this.prisma.parent_verifications.update({
      where: { id: record.id },
      data: {
        status: 'verified',
        verified_at: verifiedAt,
        // Consume the code so it can't be replayed on this row.
        verification_code: null,
        expires_at: null,
        updated_at: verifiedAt,
      },
    });
    return {
      id: verified.id,
      code: dto.code,
      expires_at: verified.expires_at?.toISOString() ?? null,
      used: true,
      verification_method: 'phone' as const,
      created_at:
        verified.created_at?.toISOString() ?? verifiedAt.toISOString(),
    };
  }
}
