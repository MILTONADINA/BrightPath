import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { AdmissionContext } from './manifest-admission.helper';
import { deploymentTargetKey } from './release-authority.types';
import {
  KEY_REVOKED_DB_MESSAGE,
  KEY_REVOKED_REFUSAL,
  replayAdmission,
  type AdmissionIntent,
  type AdmissionOutcome,
} from './release-authority-admission-write.helper';

/**
 * The serializable admission transaction of `ReleaseAuthorityAdmissionStore`
 * (review F5/F9): replay first, then the admission body; a failure after an
 * admitted body is reconciled by replay only, never by re-admitting.
 */
export async function runAdmission(
  prisma: PrismaService,
  ctx: AdmissionContext,
  bytes: string,
  intent: AdmissionIntent,
  action: 'ADMIT' | 'ADMIT_ARTIFACT',
  fn: (tx: Prisma.TransactionClient) => Promise<AdmissionOutcome>,
): Promise<AdmissionOutcome> {
  let completed = false;
  const targetKey = deploymentTargetKey(ctx.target);
  try {
    return await prisma.$transaction(
      async (tx) => {
        const prior = await replayAdmission(
          tx,
          targetKey,
          action,
          bytes,
          intent,
        );
        if (prior) return prior;
        const outcome = await fn(tx);
        completed = outcome.outcome === 'ADMITTED';
        return outcome;
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  } catch (error) {
    if (completed) {
      try {
        const prior = await replayAdmission(
          prisma,
          targetKey,
          action,
          bytes,
          intent,
        );
        if (prior) return prior;
      } catch {
        /* Reconcile only the original identity; never re-admit. */
      }
      if (!(error instanceof Prisma.PrismaClientKnownRequestError))
        return { outcome: 'INDETERMINATE', intent_id: intent.intent_id };
    }
    // A revocation committed between our read and the insert: the database
    // trigger refuses the dependent, and the outcome stays typed.
    if (
      error instanceof Error &&
      error.message.includes(KEY_REVOKED_DB_MESSAGE)
    )
      return KEY_REVOKED_REFUSAL;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return {
        outcome: 'REFUSED',
        findings: ['ALREADY_ADMITTED_OR_SEQUENCE_TAKEN'],
      };
    }
    return { outcome: 'UNAVAILABLE' };
  }
}
