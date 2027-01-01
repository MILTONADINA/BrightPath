import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';

/**
 * Feature 24 LC-009 (PROVISIONAL): what a lifecycle write does in its own
 * transaction before it reads authority. It takes the lock of the line it
 * writes, then reads the session's second factor again: the request's snapshot
 * is not proof, because it may have run out while the write waited.
 */
@Injectable()
export class LocalePolicyWriteFence {
  async hold(
    tx: Prisma.TransactionClient,
    line: string,
    actorId: string,
    sessionId: string | null,
  ): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`locale-policy:${line}`}, 0))`;
    if (!(await loadSessionElevation(tx, actorId, sessionId)))
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Confirm your identity again to do this.',
      );
  }
}
