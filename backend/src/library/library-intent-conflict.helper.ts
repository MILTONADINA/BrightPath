import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  type LibraryIntentScope,
  runLibraryIntent,
} from './library-intent.helper';

/**
 * FR-013 / BP-LIBRARY-CUSTODY-001. The reasons a custody intent can lose. They
 * mirror the CHECK constraint of library_intent_conflicts.
 */
export type LibraryConflictReason =
  | 'copy_unavailable'
  | 'custody_version_changed'
  | 'copy_on_loan'
  | 'copy_reserved'
  | 'licence_capacity';

const REASONS: readonly string[] = [
  'copy_unavailable',
  'custody_version_changed',
  'copy_on_loan',
  'copy_reserved',
  'licence_capacity',
];

/** A custody compare-and-set that lost; still a 409 to the caller. */
export class LibraryCustodyConflictException extends ConflictException {
  constructor(
    readonly reason: LibraryConflictReason,
    message: string,
    readonly alreadyRecorded = false,
  ) {
    super(message);
  }
}

export interface LibraryConflictContext {
  scope: LibraryIntentScope;
  digest: string;
  /** The copy or licence the losing intent tried to change. */
  resourceId: string;
}

/**
 * Runs one custody intent. A retry of an intent that already lost is answered
 * from its stored CONFLICTED row (same reason) and is never re-run, so a copy
 * freed later cannot turn a recorded conflict into a success. Otherwise it is
 * the ordinary FR-003 intent run.
 */
export async function runLibraryCustodyIntent<T extends { id: string }>(
  tx: Prisma.TransactionClient,
  scope: LibraryIntentScope,
  digest: string,
  perform: () => Promise<T>,
  replay: (resourceId: string) => Promise<T | null>,
): Promise<T> {
  const prior = await tx.library_intent_conflicts.findFirst({
    where: { tenant_id: scope.tenantId, intent_id: scope.intentId },
    select: {
      organization_id: true,
      operation: true,
      digest: true,
      reason: true,
    },
  });
  if (prior) {
    if (prior.organization_id !== scope.organizationId) {
      throw new NotFoundException('Not found');
    }
    if (prior.operation !== scope.operation || prior.digest !== digest) {
      throw new ConflictException(
        'Intent was already used for a different request',
      );
    }
    throw new LibraryCustodyConflictException(
      REASONS.includes(prior.reason)
        ? (prior.reason as LibraryConflictReason)
        : 'custody_version_changed',
      'Intent was already resolved as a conflict',
      true,
    );
  }
  return runLibraryIntent(tx, scope, digest, perform, replay);
}

/**
 * Stores a losing custody intent as CONFLICTED with its reason, outside the
 * rolled-back transaction. It writes nothing else: a conflict never becomes a
 * fine, a loss or an educational-record block. A concurrent retry that stores
 * the same intent first is not an error.
 */
export async function recordLibraryIntentConflict(
  prisma: PrismaService,
  context: LibraryConflictContext | undefined,
  failure: unknown,
): Promise<void> {
  if (
    !context ||
    !(failure instanceof LibraryCustodyConflictException) ||
    failure.alreadyRecorded
  ) {
    return;
  }
  try {
    await prisma.library_intent_conflicts.create({
      data: {
        tenant_id: context.scope.tenantId,
        organization_id: context.scope.organizationId,
        operation: context.scope.operation,
        intent_id: context.scope.intentId,
        digest: context.digest,
        resource_id: context.resourceId,
        reason: failure.reason,
      },
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      return;
    }
    // The caller still gets the conflict; the storage failure is an ops signal.
    new Logger('LibraryIntentConflict').error(
      'Could not store a CONFLICTED library intent',
    );
  }
}
