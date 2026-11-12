import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';

/**
 * FR-003 (BP-GLOBAL-AC-004) / BP-LIBRARY-INTENT-001. Every library mutation
 * takes a client `intent_id`. The first request with an intent performs its
 * effect and records one library_intents row in the same transaction, so the
 * effect and its record commit or roll back together. A retry with the same
 * intent and the same request returns the resource that intent created; the
 * same intent with a different request is a 409; an intent held by another school
 * reads as absent (404), so no foreign id is confirmed.
 */
export interface LibraryIntentScope {
  tenantId: string;
  organizationId: string;
  operation: string;
  intentId: string;
}

/** Digest of the effect-defining request, bound to the operation name. */
export function libraryIntentDigest(
  operation: string,
  payload: unknown,
): string {
  return idempotencyFingerprint(`library-intent:${operation}`, payload);
}

export async function runLibraryIntent<T extends { id: string }>(
  tx: Prisma.TransactionClient,
  scope: LibraryIntentScope,
  digest: string,
  perform: () => Promise<T>,
  replay: (resourceId: string) => Promise<T | null>,
): Promise<T> {
  const prior = await tx.library_intents.findFirst({
    where: { tenant_id: scope.tenantId, intent_id: scope.intentId },
    select: {
      organization_id: true,
      operation: true,
      digest: true,
      resource_id: true,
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
    const existing = await replay(prior.resource_id);
    if (!existing) throw new NotFoundException('Not found');
    return existing;
  }
  const result = await perform();
  await tx.library_intents.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      operation: scope.operation,
      intent_id: scope.intentId,
      digest,
      resource_id: result.id,
    },
  });
  return result;
}
