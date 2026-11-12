import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityMfaService } from './security-mfa.service';
import { SecurityMfaBackupCodesService } from './security-mfa-backup-codes.service';
import { verifyMfaSession } from './security-mfa-verify.helper';
import { disableFactorsAndEndAssurance } from './factor-removal-revocation.helper';

export interface TwoFactorStatusResult {
  id: string;
  user_id: string;
  enabled: boolean;
  secret: string;
  backup_codes: string[];
  created_at: Date | null;
}

/**
 * Read view of the caller's two-factor enrollment. The TOTP secret and backup
 * codes are deliberately omitted — secrets are never returned on a status read
 * (mirrors the settings safeApiKeyView pattern). `verified` reflects whether the
 * user has proven control of the authenticator (a valid TOTP code was entered).
 */
export interface TwoFactorStatusView {
  id: string;
  user_id: string;
  enabled: boolean;
  method: string;
  verified: boolean;
  created_at: Date | null;
  updated_at: Date | null;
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

  /**
   * The caller's current two-factor status. Self-scoped by userId (the JWT sub),
   * so the caller only ever reads their own enrollment — user_mfa carries no
   * tenant_id and needs none here. Returns null when 2FA was never configured;
   * a disabled-but-previously-enrolled row surfaces as `enabled: false`. The
   * secret and backup codes are never included.
   */
  async status(userId: string): Promise<TwoFactorStatusView | null> {
    if (!userId) return null;
    const row = await this.prisma.user_mfa.findFirst({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      select: {
        id: true,
        user_id: true,
        is_enabled: true,
        method: true,
        verified_at: true,
        created_at: true,
        updated_at: true,
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      user_id: row.user_id,
      enabled: !!row.is_enabled,
      method: row.method,
      verified: !!row.verified_at,
      created_at: row.created_at ?? null,
      updated_at: row.updated_at ?? null,
    };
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

  /**
   * Feature 42 FR-010 / US-42.4: disable the caller's factors and, in the same
   * transaction, end every elevation and session (device and BFF) they vouched
   * for. A replayed disable changes nothing and ends nothing.
   */
  async disable(userId: string): Promise<{ success: boolean }> {
    await disableFactorsAndEndAssurance(this.prisma, userId);
    return { success: true };
  }

  /** Verify a TOTP or backup code for the caller. */
  async verify(
    userId: string,
    code: string,
    identity?: unknown,
  ): Promise<{ valid: boolean }> {
    const result = await verifyMfaSession(
      this.backupCodes,
      this.prisma,
      userId,
      code,
      identity,
    );
    return { valid: result.valid };
  }

  /** Regenerate the caller's single-use backup codes. */
  async regenerateBackupCodes(userId: string): Promise<{ codes: string[] }> {
    const tenantId = (await this.tenantOf(userId)) ?? undefined;
    const codes = await this.backupCodes.regenerate(userId, tenantId);
    return { codes };
  }
}
