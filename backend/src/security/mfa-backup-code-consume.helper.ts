import { HttpException, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { RateLimitService } from '../cache/rate-limit.service';
import {
  MFA_BACKUP_DIGEST_PREFIX,
  backupCodeDigest,
  digestsEqual,
  normalizeBackupCode,
} from './mfa-backup-code-digest.helper';

/** INV-SEC-100: attempts per user per window; every attempt is charged. */
export const MFA_BACKUP_ATTEMPT_LIMIT = 5;
export const MFA_BACKUP_ATTEMPT_WINDOW_SECONDS = 900;

/**
 * Charge the per-user budget BEFORE comparing anything, so parallel guesses
 * cannot outrun the counter. Past the limit even the right code is refused.
 */
async function chargeAttempt(
  rateLimit: RateLimitService,
  userId: string,
): Promise<void> {
  const budget = await rateLimit.check(
    `mfa-backup-code:${userId}`,
    MFA_BACKUP_ATTEMPT_LIMIT,
    MFA_BACKUP_ATTEMPT_WINDOW_SECONDS,
  );
  if (!budget.allowed)
    throw new HttpException(
      {
        code: 'MFA_BACKUP_CODE_ATTEMPTS_EXHAUSTED',
        message: 'Too many attempts. Please try again later.',
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
}

/**
 * Single-use check: the keyed digest is compared in constant time against the
 * user's unused rows, then that one row is claimed with `used_at IS NULL` in
 * the UPDATE so two concurrent requests cannot both succeed.
 */
export async function consumeBackupCode(
  prisma: PrismaService,
  rateLimit: RateLimitService,
  userId: string,
  code: string,
): Promise<boolean> {
  const expected = backupCodeDigest(userId, code); // throws when key unset
  await chargeAttempt(rateLimit, userId);
  if (normalizeBackupCode(code) === null) return false;

  const rows = await prisma.$queryRaw<Array<{ id: string; code_hash: string }>>(
    Prisma.sql`
      SELECT id, code_hash
      FROM public.mfa_backup_codes
      WHERE user_id = ${userId}::uuid
        AND used_at IS NULL
        AND code_hash LIKE ${`${MFA_BACKUP_DIGEST_PREFIX}%`}
    `,
  );
  let matchId: string | null = null;
  for (const row of rows)
    if (digestsEqual(row.code_hash, expected)) matchId = row.id;
  if (matchId === null) return false;

  const claimed = await prisma.$queryRaw<Array<{ id: string }>>(
    Prisma.sql`
      UPDATE public.mfa_backup_codes
      SET used_at = ${new Date()}
      WHERE id = ${matchId}::uuid
        AND user_id = ${userId}::uuid
        AND used_at IS NULL
      RETURNING id
    `,
  );
  return claimed.length > 0;
}

/** True when the user holds only retired pre-hardening codes. */
export async function hasOnlyRetiredBackupCodes(
  prisma: PrismaService,
  userId: string,
): Promise<boolean> {
  const rows = await prisma.$queryRaw<Array<{ count: bigint | number }>>(
    Prisma.sql`
      SELECT COUNT(*)::int AS count
      FROM public.mfa_backup_codes
      WHERE user_id = ${userId}::uuid
        AND code_hash NOT LIKE ${`${MFA_BACKUP_DIGEST_PREFIX}%`}
    `,
  );
  return Number(rows[0]?.count ?? 0) > 0;
}
