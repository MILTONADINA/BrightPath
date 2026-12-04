import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RateLimitService } from '../cache/rate-limit.service';
import {
  consumeBackupCode,
  hasOnlyRetiredBackupCodes,
} from './mfa-backup-code-consume.helper';
import { SecurityMfaService } from './security-mfa.service';
import type { MfaFactorProof } from './security-mfa-factor-version.helper';
import {
  generatePlaintextBackupCodes,
  replaceMfaBackupCodes,
} from './mfa-backup-generation.helper';
import {
  MFA_VERIFY_BUDGET,
  type MfaVerifyBudget,
} from './mfa-verify-budget.helper';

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
 * the backend's BYPASSRLS Prisma connection). INV-SEC-100: each code is 80 bits
 * from a CSPRNG and only an HMAC-SHA-256 under MFA_BACKUP_CODE_HMAC_KEY bound
 * to the user is stored; the plaintext is shown exactly once. Rows from the
 * 32-bit unsalted era carry no `hmac1:` prefix, are marked used by migration
 * and never verify. Wrong guesses are budgeted per user.
 */
@Injectable()
export class SecurityMfaBackupCodesService {
  /** Number of recovery codes issued per (re)generation. */
  static readonly CODE_COUNT = 10;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mfa: SecurityMfaService,
    private readonly rateLimit: RateLimitService,
    @Inject(MFA_VERIFY_BUDGET) private readonly budget: MfaVerifyBudget,
  ) {}

  /**
   * Verify an MFA challenge: try the TOTP code first, then fall back to a
   * single-use backup recovery code. The backup-code branch is what rescues a
   * user who has lost their authenticator app.
   *
   * SEC-018: every attempt first reserves one slot of the principal's
   * verification budget, before any factor lookup, so an exhausted principal
   * gets the same typed 429 whether or not a factor exists, and the correct
   * code is refused until the window passes. A success frees its slot.
   */
  async verifyMfa(userId: string, code: string): Promise<VerifyMfaResult> {
    const reservation = await this.budget.reserve(userId);
    const result = await this.check(userId, code);
    if (result.valid) await this.budget.release(reservation);
    else await this.budget.fail(reservation);
    return result;
  }

  private async check(userId: string, code: string): Promise<VerifyMfaResult> {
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

    if (await hasOnlyRetiredBackupCodes(this.prisma, userId)) {
      return {
        valid: false,
        message:
          'Your old backup codes were retired for security. Sign in with your authenticator app, then generate new backup codes.',
      };
    }
    return { valid: false };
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
   * Atomically consume one matching unused backup code for the user; true iff
   * a still-usable code matched (single use). Throws 429 past the per-user
   * attempt budget and 503 when the digest key is not configured.
   */
  async consume(userId: string, code: string): Promise<boolean> {
    return consumeBackupCode(this.prisma, this.rateLimit, userId, code);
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
