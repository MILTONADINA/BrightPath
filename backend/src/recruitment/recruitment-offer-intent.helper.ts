import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import { offerIntentDigest } from './recruitment-offer-model.helper';

/** The recruitment tables the offer and conversion intents read and write. */
export type OfferDb = Pick<
  Prisma.TransactionClient,
  | 'recruitment_requisitions'
  | 'recruitment_offers'
  | 'recruitment_offer_operation_intents'
  | 'recruitment_employment_relationships'
  | 'recruitment_employment_conversions'
  | 'recruitment_offer_deliveries'
>;

export interface OfferIntent {
  intentId: string;
  operation: string;
  /** The offer the operation targets (null for issue). */
  offerId: string | null;
  payload: unknown;
}

/** What a write reports back so its intent row can be recorded in the same transaction. */
export interface OfferWriteOutcome<T> {
  offerId: string;
  organizationId: string;
  result: T;
}

/**
 * Looks up the offer an earlier intent produced; a reused intent with another
 * operation or digest conflicts. Reconciliation after a lost response names the
 * operation only, so the digest check applies when a digest is supplied.
 */
export async function findOfferIntentReplay(
  db: Pick<OfferDb, 'recruitment_offer_operation_intents'>,
  tenantId: string,
  intentId: string,
  operation: string,
  digest?: string,
): Promise<string | null> {
  const row = await db.recruitment_offer_operation_intents.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: { operation: true, digest: true, offer_id: true },
  });
  if (!row) return null;
  if (
    row.operation !== operation ||
    (digest !== undefined && row.digest !== digest)
  ) {
    throw new DomainException(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
      'This intent was already used for a different request',
    );
  }
  return row.offer_id;
}

/**
 * Durable intent wrapper for offer and conversion mutations. The write, its
 * intent row and its audit commit or roll back together. A replay with the
 * same intent returns what that intent produced; a race loser re-reads the winner.
 */
export async function runOfferIntent<T>(
  prisma: PrismaService,
  actor: RequisitionActor,
  intent: OfferIntent,
  write: (tx: Prisma.TransactionClient) => Promise<OfferWriteOutcome<T>>,
  replay: (db: OfferDb, offerId: string) => Promise<T>,
): Promise<T> {
  const digest = offerIntentDigest(
    intent.operation,
    intent.offerId,
    intent.payload,
  );
  try {
    return await prisma.$transaction(async (tx) => {
      const replayId = await findOfferIntentReplay(
        tx,
        actor.tenantId,
        intent.intentId,
        intent.operation,
        digest,
      );
      if (replayId) return replay(tx, replayId);
      const written = await write(tx);
      await tx.recruitment_offer_operation_intents.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: written.organizationId,
          intent_id: intent.intentId,
          operation: intent.operation,
          digest,
          offer_id: written.offerId,
          actor_user_id: actor.userId,
        },
      });
      return written.result;
    });
  } catch (error) {
    if ((error as { code?: string }).code !== 'P2002') throw error;
    const winnerId = await findOfferIntentReplay(
      prisma,
      actor.tenantId,
      intent.intentId,
      intent.operation,
      digest,
    );
    if (!winnerId) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
        'The offer changed while it was being written',
      );
    }
    return replay(prisma, winnerId);
  }
}
