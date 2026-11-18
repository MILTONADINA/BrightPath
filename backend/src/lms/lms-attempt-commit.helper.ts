import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import type { PrismaService } from '../prisma/prisma.service';
import type { LmsSubmitView } from './lms-attempt-view.helper';

type Tx = Prisma.TransactionClient;

/** Marker for a commit whose outcome this request cannot know. */
export const LMS_COMMIT_INDETERMINATE = Symbol('LMS_COMMIT_INDETERMINATE');

/**
 * Feature 64 FR-006 explicit outcome for a submit whose commit answer was lost. It carries
 * no attempt identity or receipt, because none was observed; a retry with the same
 * `intent_id` reconciles to the original attempt through the replay path.
 */
export interface LmsIndeterminateSubmitView {
  attempt: { state: 'INDETERMINATE'; intent_id: string };
  version: null;
  receipt: null;
  lateness: null;
}

export const indeterminateSubmitView = (
  intentId: string,
): LmsIndeterminateSubmitView => ({
  attempt: { state: 'INDETERMINATE', intent_id: intentId },
  version: null,
  receipt: null,
  lateness: null,
});

/** Narrows a submit outcome to a committed view; an indeterminate outcome is an error here. */
export function committedSubmitView(
  out: LmsSubmitView | LmsIndeterminateSubmitView,
): LmsSubmitView {
  if (out.attempt.state === 'INDETERMINATE') {
    throw new Error(
      'Submit outcome is INDETERMINATE; retry with the same intent to reconcile.',
    );
  }
  return out as LmsSubmitView;
}

/**
 * RELEASE-AUTH-AC-010 uncertainty semantics for the submit transaction. A failure raised
 * while the transaction body runs is before any possible commit: every write rolls back,
 * nothing is recorded, and the error is rethrown unchanged (no fake reconciliation
 * identity). A rejection after the body finished is after a possible commit: the outcome is
 * indeterminate and converges through the original intent on retry. Typed domain refusals
 * are never reclassified.
 */
export async function commitOrIndeterminate<T>(
  prisma: PrismaService,
  body: (tx: Tx) => Promise<T>,
): Promise<T | typeof LMS_COMMIT_INDETERMINATE> {
  let bodyFinished = false;
  try {
    return await prisma.$transaction(async (tx: Tx) => {
      const value = await body(tx);
      bodyFinished = true;
      return value;
    });
  } catch (error) {
    if (!bodyFinished || error instanceof DomainException) throw error;
    return LMS_COMMIT_INDETERMINATE;
  }
}
