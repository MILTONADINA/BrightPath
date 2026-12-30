import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { backupCodeDigest } from './mfa-backup-code-digest.helper';
import {
  loadMfaChallengeFactor,
  markExpectedMfaFactorVerified,
  type MfaChallengeFactor,
  type MfaFactorProof,
} from './security-mfa-factor-version.helper';
import { createOrRotateMfaEnrollment } from './security-mfa-applied-schema-write.helper';
import {
  disableFactorsAndEndAssurance,
  removeFactorByIdAndEndAssurance,
} from './factor-removal-revocation.helper';

@Injectable()
export class SecurityMfaService {
  constructor(
    private prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  /**
   * Load a user_mfa row by id and confirm its owning user lives in the caller's
   * tenant. user_mfa carries no tenant_id of its own, so isolation is enforced
   * via the owner's profile (mirrors SecurityWriteService.assertSameTenant).
   * Prevents an admin in tenant A from touching tenant B's MFA records by id.
   */
  private async findMfaInTenant(callerId: string, mfaId: string) {
    if (!callerId) throw new ForbiddenException('User context required');
    const caller = await this.prisma.profiles.findUnique({
      where: { id: callerId },
      select: { tenant_id: true },
    });
    if (!caller?.tenant_id)
      throw new ForbiddenException('Tenant context required');

    const mfa = await this.prisma.user_mfa.findUnique({
      where: { id: mfaId },
      select: { id: true, user_id: true },
    });
    if (!mfa) throw new NotFoundException('MFA method not found');

    const owner = await this.prisma.profiles.findFirst({
      where: { id: mfa.user_id, tenant_id: caller.tenant_id },
      select: { id: true },
    });
    if (!owner) throw new NotFoundException('MFA method not found');
    return mfa;
  }

  /** Mark a specific MFA method (by row id) verified for its owner. */
  async verifyMfaMethodById(callerId: string, mfaId: string) {
    await this.findMfaInTenant(callerId, mfaId);
    await this.prisma.user_mfa.update({
      where: { id: mfaId },
      data: {
        is_enabled: true,
        verified_at: new Date(),
        updated_at: new Date(),
      },
    });
    return { success: true };
  }

  /** Remove a specific MFA method (by row id), tenant-scoped. */
  // Feature 42 FR-010: removal ends the owner's elevations and sessions in
  // the same transaction (factor-removal-revocation.helper).
  async removeMfaMethodById(callerId: string, mfaId: string) {
    return removeFactorByIdAndEndAssurance(this.prisma, callerId, mfaId);
  }

  async getMFAStatus(userId: string) {
    const userMfa = await this.prisma.user_mfa.findFirst({
      where: { user_id: userId, is_enabled: true },
      // Never use Prisma's implicit all-column projection here: the generated
      // model includes pending `version`, while the applied table does not.
      select: { method: true, verified_at: true },
    });
    // `verified` distinguishes an enrollment that is merely created from one the
    // user has proven control of by entering a valid TOTP code (verified_at).
    return {
      enabled: !!userMfa,
      method: userMfa?.method,
      verified: !!userMfa?.verified_at,
    };
  }

  /**
   * Mark the user's enabled MFA enrollment as verified once a TOTP code has been
   * proven valid. Idempotent — once stamped, re-verification leaves the factor
   * version stable so it does not invalidate other session-bound MFA proofs.
   */
  async markVerified(
    userId: string,
    expected: MfaChallengeFactor,
  ): Promise<MfaFactorProof | null> {
    return markExpectedMfaFactorVerified(this.prisma, userId, expected);
  }

  async getMFAChallengeFactor(
    userId: string,
  ): Promise<MfaChallengeFactor | null> {
    return loadMfaChallengeFactor(this.prisma, this.encryption, userId);
  }

  async getMFASecret(userId: string): Promise<string | null> {
    return (await this.getMFAChallengeFactor(userId))?.secret ?? null;
  }

  async enableMFA(userId: string, method: string, secret: string) {
    // Encrypt the shared TOTP secret before persisting — the column name
    // (secret_encrypted) now reflects reality.
    const secretEncrypted = this.encryption.encrypt(secret);

    return createOrRotateMfaEnrollment(
      this.prisma,
      userId,
      method,
      secretEncrypted,
    );
  }

  async disableMFA(userId: string) {
    return disableFactorsAndEndAssurance(this.prisma, userId);
  }

  /** INV-SEC-100: keyed digest bound to the user, never a bare SHA-256. */
  private hashBackupCode(userId: string, code: string): string {
    return backupCodeDigest(userId, code);
  }

  async generateBackupCodes(userId: string, codes: string[]) {
    // Digest first: with no key configured nothing is invalidated.
    const hashes = codes.map((code) => this.hashBackupCode(userId, code));
    await this.prisma.backup_codes.updateMany({
      where: { user_id: userId, is_used: false },
      data: { is_used: true },
    });

    const codePromises = hashes.map((hash) =>
      this.prisma.backup_codes.create({
        data: {
          user_id: userId,
          code_hash: hash,
          is_used: false,
        },
      }),
    );
    await Promise.all(codePromises);
    return codes;
  }

  async verifyBackupCode(userId: string, code: string): Promise<boolean> {
    const hashedCode = this.hashBackupCode(userId, code);
    const backupCode = await this.prisma.backup_codes.findFirst({
      where: { user_id: userId, code_hash: hashedCode, is_used: false },
    });

    if (!backupCode) return false;

    const claimed = await this.prisma.backup_codes.updateMany({
      where: { id: backupCode.id, user_id: userId, is_used: false },
      data: { is_used: true },
    });

    return claimed.count === 1;
  }
}
