import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { createHash } from 'crypto';

@Injectable()
export class SecurityMfaService {
  constructor(
    private prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  async getMFAStatus(userId: string) {
    const userMfa = await this.prisma.user_mfa.findFirst({
      where: { user_id: userId, is_enabled: true },
    });
    return { enabled: !!userMfa, method: userMfa?.method };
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
        data: { is_enabled: true, secret_encrypted: secretEncrypted },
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
      data: { is_enabled: false },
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
