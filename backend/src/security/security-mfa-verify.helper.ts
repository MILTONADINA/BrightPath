import { ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { recordMfaSessionProof } from '../auth/mfa-session-proof.helper';
import type {
  SecurityMfaBackupCodesService,
  VerifyMfaResult,
} from './security-mfa-backup-codes.service';

/** Verify a challenge and, for self-service HTTP calls, bind it to the session. */
export async function verifyMfaSession(
  backupCodes: Pick<SecurityMfaBackupCodesService, 'verifyMfa'>,
  prisma: PrismaService | undefined,
  userId: string,
  code: string,
  identity?: unknown,
): Promise<VerifyMfaResult> {
  const result = await backupCodes.verifyMfa(userId, code);
  const { factorProof, ...publicResult } = result;
  if (!result.valid || identity === undefined) return publicResult;

  const sessionUserId =
    identity && typeof identity === 'object'
      ? (identity as { sub?: string }).sub
      : undefined;
  // Admin-assisted recovery verifies the TARGET's factor; it must never mark
  // the ADMIN's bearer session as second-factor authenticated for that target.
  if (sessionUserId !== userId) return publicResult;
  if (!prisma) {
    throw new ServiceUnavailableException({
      code: 'MFA_PROOF_UNAVAILABLE',
      message: 'Unable to record MFA verification. Please try again.',
    });
  }
  if (!factorProof) {
    throw new ServiceUnavailableException({
      code: 'MFA_FACTOR_PROOF_UNAVAILABLE',
      message: 'Unable to bind MFA verification. Please try again.',
    });
  }
  await recordMfaSessionProof(prisma, userId, identity, factorProof);
  return publicResult;
}
