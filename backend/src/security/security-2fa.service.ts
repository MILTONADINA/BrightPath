import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityMfaService } from './security-mfa.service';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';

export interface TwoFactorStatusResult {
  id: string;
  user_id: string;
  enabled: boolean;
  secret: string;
  backup_codes: string[];
  created_at: Date | null;
}

/**
 * Security2faService — caller-scoped (no :userId) two-factor operations backing
 * the portal's account-security page. Enrollment generates a fresh TOTP secret
 * and a batch of single-use recovery codes; verification and regeneration reuse
 * the shared backup-code service. All methods operate on the authenticated
 * caller only.
 */
@Injectable()
export class Security2faService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mfa: SecurityMfaService,
    private readonly backupCodes: SecurityMfaBackupCodesService,
  ) {}

  private async tenantOf(userId: string): Promise<string | null> {
    if (!userId) return null;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /** Enable TOTP for the caller; returns the secret + one-time backup codes. */
  async enable(userId: string): Promise<TwoFactorStatusResult> {
    const otplib = await import('otplib');
    const secret = otplib.generateSecret();
    const row = await this.mfa.enableMFA(userId, 'totp', secret);
    const tenantId = (await this.tenantOf(userId)) ?? undefined;
    const codes = await this.backupCodes.regenerate(userId, tenantId);
    return {
      id: row.id,
      user_id: userId,
      enabled: true,
      secret,
      backup_codes: codes,
      created_at: row.created_at ?? null,
    };
  }

  /** Verify a TOTP or backup code for the caller. */
  async verify(userId: string, code: string): Promise<{ valid: boolean }> {
    const result = await this.backupCodes.verifyMfa(userId, code);
    return { valid: result.valid };
  }

  /** Regenerate the caller's single-use backup codes. */
  async regenerateBackupCodes(userId: string): Promise<{ codes: string[] }> {
    const tenantId = (await this.tenantOf(userId)) ?? undefined;
    const codes = await this.backupCodes.regenerate(userId, tenantId);
    return { codes };
  }
}
