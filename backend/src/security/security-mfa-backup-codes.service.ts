import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SecurityMfaService } from './security-mfa.service';
import type { MfaFactorProof } from './security-mfa-factor-version.helper';
import {
  generatePlaintextBackupCodes,
  replaceMfaBackupCodes,
} from './mfa-backup-generation.helper';

export interface VerifyMfaResult {
  valid: boolean;
  method?: string;
  backupCodesRemaining?: number;
  message?: string;
  factorProof?: MfaFactorProof;
}

/**
 * SecurityMfaBackupCodesService — persists single-use MFA recovery codes so a
 * user who loses their authenticator app can still recover access.
 *
 * Codes are stored in public.mfa_backup_codes (deny-all RLS; written only via
 * the backend's BYPASSRLS Prisma connection). Only the SHA-256 hash is stored —
 * the plaintext is shown to the user exactly once at enable/regenerate time.
 *
 * SHA-256 (not bcrypt/argon2) matches the existing backup-code hashing already
 * used in security-mfa.service.ts and integrations-credentials.service.ts. The
 * codes are high-entropy 8-hex-char (32-bit) random values, so a fast hash is
 * acceptable here — the lockout service throttles guesses, and the codes are
 * single-use.
 */
@Injectable()
export class SecurityMfaBackupCodesService {
  /** Number of recovery codes issued per (re)generation. */
  static readonly CODE_COUNT = 10;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mfa: SecurityMfaService,
  ) {}

  /**
   * Verify an MFA challenge: try the TOTP code first, then fall back to a
   * single-use backup recovery code. The backup-code branch is what rescues a
   * user who has lost their authenticator app.
   */
  async verifyMfa(userId: string, code: string): Promise<VerifyMfaResult> {
    const status = await this.mfa.getMFAStatus(userId);
    if (!status.enabled) {
      return { valid: false, message: 'MFA not enabled for this user' };
    }

    const factor = await this.mfa.getMFAChallengeFactor(userId);
    if (!factor) {
      return { valid: false, message: 'MFA secret not found' };
    }

    const otplib = await import('otplib');
    // verify() returns a VerifyResult object ({ valid: true, ... } | { valid: false }),
    // NOT a boolean — both shapes are truthy, so we MUST read `.valid` or every
    // code (valid or forged) would pass and fully bypass 2FA.
    const result = await otplib.verify({ token: code, secret: factor.secret });
    if (result.valid) {
      // Proving a valid TOTP code completes enrollment: stamp verified_at so the
      // portal's status flips from "pending verification" to active.
      const factorProof = await this.mfa.markVerified(userId, factor);
      if (!factorProof) {
        return { valid: false, message: 'MFA factor changed; try again' };
      }
      return { valid: true, method: 'totp', factorProof };
    }

    if (await this.consume(userId, code)) {
      const factorProof = await this.mfa.markVerified(userId, factor);
      if (!factorProof) {
        return { valid: false, message: 'MFA factor changed; try again' };
      }
      return {
        valid: true,
        method: 'backup_code',
        factorProof,
        backupCodesRemaining: await this.remaining(userId),
      };
    }

    return { valid: false };
  }

  private hashCode(code: string): string {
    return createHash('sha256').update(code.trim().toLowerCase()).digest('hex');
  }

  /**
   * Invalidate every still-usable code for the user, persist a fresh batch of
   * hashed codes, and return the PLAINTEXT codes once for the caller to surface
   * to the user. Old unused codes are marked used (not deleted) to preserve the
   * audit trail of when they were superseded.
   */
  async regenerate(userId: string, tenantId?: string): Promise<string[]> {
    const codes = generatePlaintextBackupCodes(
      SecurityMfaBackupCodesService.CODE_COUNT,
    );
    await replaceMfaBackupCodes(this.prisma, userId, tenantId, codes);

    return codes;
  }

  /**
   * Atomically consume one matching unused backup code for the user.
   *
   * Returns true iff a still-usable code matched the supplied plaintext, in
   * which case that code is marked used (single-use). The UPDATE ... WHERE used
   * the partial index and the `used_at IS NULL` guard so a concurrent request
   * cannot consume the same code twice.
   */
  async consume(userId: string, code: string): Promise<boolean> {
    const hash = this.hashCode(code);
    const now = new Date();

    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`
        UPDATE public.mfa_backup_codes
        SET used_at = ${now}
        WHERE id = (
          SELECT id
          FROM public.mfa_backup_codes
          WHERE user_id = ${userId}::uuid
            AND code_hash = ${hash}
            AND used_at IS NULL
          ORDER BY created_at ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        )
        RETURNING id
      `,
    );

    return rows.length > 0;
  }

  /**
   * Total issued vs. used backup-code counts for a user, for the portal's
   * "N of M codes remaining" status display.
   */
  async status(userId: string): Promise<{ total: number; used: number }> {
    const rows = await this.prisma.$queryRaw<
      Array<{ total: bigint | number; used: bigint | number }>
    >(
      Prisma.sql`
        SELECT COUNT(*)::int AS total,
               COUNT(*) FILTER (WHERE used_at IS NOT NULL)::int AS used
        FROM public.mfa_backup_codes
        WHERE user_id = ${userId}::uuid
      `,
    );
    return {
      total: Number(rows[0]?.total ?? 0),
      used: Number(rows[0]?.used ?? 0),
    };
  }

  /** Count of still-usable backup codes remaining for the user. */
  async remaining(userId: string): Promise<number> {
    const rows = await this.prisma.$queryRaw<Array<{ count: bigint | number }>>(
      Prisma.sql`
        SELECT COUNT(*)::int AS count
        FROM public.mfa_backup_codes
        WHERE user_id = ${userId}::uuid AND used_at IS NULL
      `,
    );
    return Number(rows[0]?.count ?? 0);
  }
}
