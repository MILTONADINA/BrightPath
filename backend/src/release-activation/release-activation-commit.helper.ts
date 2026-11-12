import { Logger } from '@nestjs/common';
import { Prisma, type release_receipts } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ReleaseActivationState } from './release-activation-states';

export interface ReleaseTransitionCommit {
  profileId: string;
  manifestDigest: string;
  manifestSequence: bigint;
  fromState: ReleaseActivationState;
  toState: ReleaseActivationState;
  receiptRef: string;
  intentId: string;
  actorId: string;
  signers: string[];
  /** Activation row read before the attempt; null = admitted-but-DISABLED. */
  current: { id: string; row_version: number } | null;
}

export type ReleaseReceiptRow = release_receipts;

const logger = new Logger('ReleaseActivationCommit');

function stateConflict(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_ACTIVATION_STATE_CONFLICT,
    'The activation changed concurrently; the last committed state is retained.',
  );
}

/**
 * Commit the transition and its append-only receipt in ONE serializable
 * transaction. The activation row moves by compare-and-set on
 * (id, state, row_version), so a concurrent writer or a lost-response retry
 * that raced another transition fails with no partial change.
 */
export async function commitReleaseTransition(
  prisma: PrismaService,
  input: ReleaseTransitionCommit,
): Promise<ReleaseReceiptRow> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const receipt = await tx.release_receipts.create({
          data: {
            profile_id: input.profileId,
            manifest_digest: input.manifestDigest,
            manifest_sequence: input.manifestSequence,
            from_state: input.fromState,
            to_state: input.toState,
            outcome: 'COMMITTED',
            failure_code: null,
            signers: input.signers,
            receipt_ref: input.receiptRef,
            intent_id: input.intentId,
            actor_id: input.actorId,
          },
        });
        const now = new Date();
        if (input.current) {
          const moved = await tx.release_activations.updateMany({
            where: {
              id: input.current.id,
              profile_id: input.profileId,
              manifest_digest: input.manifestDigest,
              state: input.fromState,
              row_version: input.current.row_version,
            },
            data: {
              state: input.toState,
              receipt_id: receipt.receipt_id,
              row_version: { increment: 1 },
              updated_at: now,
            },
          });
          if (moved.count !== 1) throw stateConflict();
        } else {
          await tx.release_activations.create({
            data: {
              profile_id: input.profileId,
              manifest_digest: input.manifestDigest,
              manifest_sequence: input.manifestSequence,
              state: input.toState,
              receipt_id: receipt.receipt_id,
              row_version: 1,
              updated_at: now,
            },
          });
        }
        return receipt;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  } catch (error) {
    if (error instanceof DomainException) throw error;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2002' || error.code === 'P2034')
    ) {
      throw stateConflict();
    }
    throw error;
  }
}

export interface ReleaseTransitionFailure {
  profileId: string;
  manifestDigest: string;
  committedState: ReleaseActivationState;
  requestedState: string;
  receiptRef: string;
  intentId: string;
  actorId: string;
  failureCode: string;
}

/**
 * Record a typed failure as a REJECTED receipt. It never touches the
 * activation row, so the last committed state is retained. Losing this record
 * must not mask the original typed denial returned to the caller.
 */
export async function recordReleaseTransitionFailure(
  prisma: PrismaService,
  failure: ReleaseTransitionFailure,
): Promise<void> {
  try {
    await prisma.release_receipts.create({
      data: {
        profile_id: failure.profileId,
        manifest_digest: failure.manifestDigest,
        manifest_sequence: null,
        from_state: failure.committedState,
        to_state: failure.requestedState,
        outcome: 'REJECTED',
        failure_code: failure.failureCode,
        signers: [],
        receipt_ref: failure.receiptRef,
        intent_id: failure.intentId,
        actor_id: failure.actorId,
      },
    });
  } catch {
    logger.error(
      `release transition failure receipt not recorded (code=${failure.failureCode})`,
    );
  }
}
