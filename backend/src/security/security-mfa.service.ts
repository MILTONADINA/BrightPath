import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { createHash } from 'crypto';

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
  async removeMfaMethodById(callerId: string, mfaId: string) {
    await this.findMfaInTenant(callerId, mfaId);
    await this.prisma.user_mfa.delete({ where: { id: mfaId } });
    return { success: true };
  }

  async getMFAStatus(userId: string) {
    const userMfa = await this.prisma.user_mfa.findFirst({
      where: { user_id: userId, is_enabled: true },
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
  async markVerified(userId: string) {
    await this.prisma.user_mfa.updateMany({
      // verified_at versions the enrolled factor for session proofs. Do not
      // refresh it on every login or verifying one device would invalidate all
      // other already-verified sessions.
      where: { user_id: userId, is_enabled: true, verified_at: null },
      data: { verified_at: new Date(), updated_at: new Date() },
    });
  }

  async getMFASecret(userId: string): Promise<string | null> {
    const userMfa = await this.prisma.user_mfa.findFirst({
      where: { user_id: userId, is_enabled: true },
      select: { secret_encrypted: true },
    });
    const stored = userMfa?.secret_encrypted ?? null;
    if (!stored) return null;
    // The TOTP secret is encrypted at rest (AES-256-GCM). Tolerate legacy
    // plaintext secrets written before encryption was added: decrypt throws on
    // non-ciphertext, in which case the stored value is the raw secret.
    try {
      return this.encryption.decrypt(stored);
    } catch {
      return stored;
    }
  }

  async enableMFA(userId: string, method: string, secret: string) {
    // Encrypt the shared TOTP secret before persisting — the column name
    // (secret_encrypted) now reflects reality.
    const secretEncrypted = this.encryption.encrypt(secret);

    const existing = await this.prisma.user_mfa.findFirst({
      where: { user_id: userId, method },
    });

    if (existing) {
      return this.prisma.user_mfa.update({
        where: { id: existing.id },
        data: {
          is_enabled: true,
          secret_encrypted: secretEncrypted,
          // A rotated secret is unproven. Keeping the prior timestamp makes
          // mandatory-MFA treat the brand-new authenticator as verified.
          verified_at: null,
          updated_at: new Date(),
        },
      });
    }

    return this.prisma.user_mfa.create({
      data: {
        user_id: userId,
        method,
        is_enabled: true,
        secret_encrypted: secretEncrypted,
      },
    });
  }

  async disableMFA(userId: string) {
    return this.prisma.user_mfa.updateMany({
      where: { user_id: userId },
      // Clear proof when disabling so a later re-enrolment cannot inherit it.
      data: { is_enabled: false, verified_at: null, updated_at: new Date() },
    });
  }

  private hashBackupCode(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }

  async generateBackupCodes(userId: string, codes: string[]) {
    await this.prisma.backup_codes.updateMany({
      where: { user_id: userId, is_used: false },
      data: { is_used: true },
    });

    const codePromises = codes.map((code) =>
      this.prisma.backup_codes.create({
        data: {
          user_id: userId,
          code_hash: this.hashBackupCode(code),
          is_used: false,
        },
      }),
    );
    await Promise.all(codePromises);
    return codes;
  }

  async verifyBackupCode(userId: string, code: string): Promise<boolean> {
    const hashedCode = this.hashBackupCode(code);
    const backupCode = await this.prisma.backup_codes.findFirst({
      where: { user_id: userId, code_hash: hashedCode, is_used: false },
    });

    if (!backupCode) return false;

    await this.prisma.backup_codes.update({
      where: { id: backupCode.id },
      data: { is_used: true },
    });

    return true;
  }
}
