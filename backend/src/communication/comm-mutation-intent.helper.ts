import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';

/**
 * features/feature-09 FR-026 durable intent replay (API_DESIGN_SPEC idempotency
 * contract) for the mutations whose own rows carry no intent: lift user block,
 * recipient-link change and locale-template create (comm_mutation_intents).
 *
 * The claim is inserted in the same transaction as the effect, before it, so a
 * concurrent request with the same intent waits on the unique key and then
 * replays. A repeat with the same operation, actor, scope and request digest
 * replays the first result by its result_ref; anything else is 409.
 */
export type CommIntentOperation =
  | 'communication.user_block.lift'
  | 'communication.recipient_link.change'
  | 'communication.locale_template.create';

export interface CommIntentKey {
  tenantId: string;
  intentId: string;
  operationId: CommIntentOperation;
  actorId: string;
  /** Server-derived scope of the effect, e.g. `block:<id>`. */
  scopeRef: string;
  /** Digest of the effect-defining request (path id plus body, intent excluded). */
  requestDigest: string;
}

export const COMM_INTENT_REUSED = 'COMM_INTENT_REUSED';

type Tx = Prisma.TransactionClient;

export interface CommIntentHandlers<T> {
  /** Runs first in the transaction; a refusal leaves no claim. */
  admit?: (tx: Tx) => Promise<void>;
  /** Re-read the first result inside the replaying transaction. */
  replay: (tx: Tx, resultRef: string) => Promise<T>;
  /** Perform the effect; the claim row already exists in this transaction. */
  mutate: (tx: Tx) => Promise<T>;
}

/** Digest of an effect-defining request for one operation. */
export function commIntentDigest(
  operationId: CommIntentOperation,
  request: Record<string, unknown>,
): string {
  return idempotencyFingerprint(`comm-intent:${operationId}`, request);
}

function requireIntent(intentId: unknown): void {
  if (typeof intentId !== 'string' || intentId.length === 0) {
    throw new BadRequestException('COMM_INTENT_REQUIRED');
  }
}

function sameIntent(
  prior: {
    operation_id: string;
    actor_id: string;
    scope_ref: string;
    request_digest: string;
  },
  key: CommIntentKey,
): boolean {
  return (
    prior.operation_id === key.operationId &&
    prior.actor_id === key.actorId &&
    prior.scope_ref === key.scopeRef &&
    prior.request_digest === key.requestDigest
  );
}

const isUniqueViolation = (err: unknown): boolean =>
  typeof err === 'object' &&
  err !== null &&
  (err as { code?: unknown }).code === 'P2002';

/**
 * Run one intent-keyed mutation. `resultRef` is the id the effect produces or
 * changes, known before the effect so the claim can be written first.
 */
export async function runCommIntent<T>(
  prisma: PrismaService,
  key: CommIntentKey,
  resultRef: string,
  handlers: CommIntentHandlers<T>,
): Promise<T> {
  requireIntent(key.intentId);
  const attempt = () =>
    prisma.$transaction(async (tx) => {
      await handlers.admit?.(tx);
      const prior = await tx.comm_mutation_intents.findFirst({
        where: { tenant_id: key.tenantId, intent_id: key.intentId },
      });
      if (prior) {
        // An intent id is bound to its operation, caller, scope and body; any
        // other reuse is refused without revealing the stored result.
        if (!sameIntent(prior, key)) {
          throw new ConflictException(COMM_INTENT_REUSED);
        }
        return handlers.replay(tx, prior.result_ref);
      }
      await tx.comm_mutation_intents.create({
        data: {
          tenant_id: key.tenantId,
          intent_id: key.intentId,
          operation_id: key.operationId,
          actor_id: key.actorId,
          scope_ref: key.scopeRef,
          request_digest: key.requestDigest,
          result_ref: resultRef,
        },
      });
      return handlers.mutate(tx);
    });
  try {
    return await attempt();
  } catch (err) {
    // A concurrent claim of the same intent committed first: replay it (or 409).
    // Any other unique violation repeats and propagates from the second attempt.
    if (!isUniqueViolation(err)) throw err;
    return attempt();
  }
}
