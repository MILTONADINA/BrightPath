/**
 * FR-003: durable ZERO_OR_ONE idempotency for ticket mutations.
 *
 * Transport: the global IdempotencyInterceptor handles `Idempotency-Key`
 * (24 h horizon). Beyond it, every mutation binds a body `intent_id` to the
 * catalogue operation id, actor, scope and a semantic digest in
 * `ict_support_ticket_intents`, unique on (tenant_id, intent_id). The intent
 * row is written in the SAME transaction as the effect and the audit fact, so
 * either all three commit or none does.
 *
 * Replay of the same intent and digest returns the first outcome (the ticket
 * as it now stands, flagged `replayed`). The same intent with a different
 * operation, actor or digest is a 409 IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST.
 * A concurrent duplicate that loses the unique race re-reads the winner.
 */
import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { idempotencyFingerprint } from '../../common/idempotency-fingerprint.helper';
import type { IctOperation } from '../../common/capabilities/ict-support.capabilities';

export interface IctIntentBinding {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly actorId: string;
  readonly intentId: string;
  readonly operation: IctOperation;
  readonly digest: string;
}

export interface IctIntentRecord {
  operation_id: string;
  actor_id: string;
  request_digest: string;
  ticket_id: string;
}

/** Semantic digest: operation + actor + scope + effect-defining inputs. */
export function ictIntentDigest(
  operation: IctOperation,
  actorId: string,
  scope: { organizationId: string | null; ticketId: string | null },
  semantic: Record<string, unknown>,
): string {
  return idempotencyFingerprint(
    `brightpath-ict-intent-v1:${operation.operationId}`,
    {
      actorId,
      organizationId: scope.organizationId,
      ticketId: scope.ticketId,
      semantic,
    },
  );
}

export function intentMismatch(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent id is already bound to a different request.',
  });
}

/**
 * Look up an existing intent. Returns the bound ticket id when it is a true
 * replay, throws on mismatch, and returns null when the intent is new.
 */
export async function findIctIntent(
  tx: Pick<Prisma.TransactionClient, 'ict_support_ticket_intents'>,
  binding: Omit<IctIntentBinding, 'organizationId'>,
): Promise<string | null> {
  const existing: IctIntentRecord | null =
    await tx.ict_support_ticket_intents.findFirst({
      where: { tenant_id: binding.tenantId, intent_id: binding.intentId },
      select: {
        operation_id: true,
        actor_id: true,
        request_digest: true,
        ticket_id: true,
      },
    });
  if (!existing) return null;
  if (
    existing.operation_id !== binding.operation.operationId ||
    existing.actor_id !== binding.actorId ||
    existing.request_digest !== binding.digest
  ) {
    throw intentMismatch();
  }
  return existing.ticket_id;
}

export async function recordIctIntent(
  tx: Pick<Prisma.TransactionClient, 'ict_support_ticket_intents'>,
  binding: IctIntentBinding,
  ticketId: string,
  resultVersion: number,
): Promise<void> {
  await tx.ict_support_ticket_intents.create({
    data: {
      tenant_id: binding.tenantId,
      organization_id: binding.organizationId,
      intent_id: binding.intentId,
      operation_id: binding.operation.operationId,
      actor_id: binding.actorId,
      request_digest: binding.digest,
      ticket_id: ticketId,
      result_version: resultVersion,
    },
  });
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}
