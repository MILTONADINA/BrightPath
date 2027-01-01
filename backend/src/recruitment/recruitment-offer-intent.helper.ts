import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import { offerIntentDigest } from './recruitment-offer-model.helper';
import type { RecruitmentCapability } from '../common/capabilities/recruitment.capabilities';
import {
  assertRecruitmentGrantNow,
  recruitmentGrantHeldNow,
} from './recruitment-live-grant.helper';
import { refusalsWriteNothing } from './recruitment-no-effect.helper';
import { reloadOffer } from './recruitment-offer-state.helper';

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
  /** Read live under the school lock before a write or a stored answer. */
  capability: RecruitmentCapability;
  /**
   * FR-001 (conversion): another current holder reconciles the recorded
   * outcome after the first approver lost authority.
   */
  reconciledByAnyHolder?: boolean;
  /** The typed refusal of a replay to a person who no longer holds it. */
  replayRefusal?: () => DomainException;
}

export type Authorize = (organizationId: string) => Promise<void>;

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
  actorUserId?: string,
): Promise<string | null> {
  const row = await db.recruitment_offer_operation_intents.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: {
      operation: true,
      digest: true,
      offer_id: true,
      actor_user_id: true,
    },
  });
  if (!row) return null;
  if (
    row.operation !== operation ||
    (digest !== undefined && row.digest !== digest) ||
    (actorUserId !== undefined && row.actor_user_id !== actorUserId)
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
 * same intent returns what that intent produced, to its own author while the
 * live grant still passes; a race loser re-reads the winner the same way.
 */
export async function runOfferIntent<T>(
  prisma: PrismaService,
  actor: RequisitionActor,
  intent: OfferIntent,
  write: (
    tx: Prisma.TransactionClient,
    authorize: Authorize,
  ) => Promise<OfferWriteOutcome<T>>,
  replay: (db: OfferDb, offerId: string) => Promise<T>,
): Promise<T> {
  const digest = offerIntentDigest(
    intent.operation,
    intent.offerId,
    intent.payload,
  );
  const authorizer =
    (tx: Prisma.TransactionClient): Authorize =>
    (organizationId) =>
      assertRecruitmentGrantNow(tx, actor, organizationId, intent.capability);
  const authorizeReplay = async (
    tx: Prisma.TransactionClient,
    organizationId: string,
  ) => {
    if (!intent.replayRefusal) return authorizer(tx)(organizationId);
    const held = await recruitmentGrantHeldNow(
      tx,
      actor,
      organizationId,
      intent.capability,
    );
    if (!held) throw intent.replayRefusal();
  };
  const stored = async (tx: Prisma.TransactionClient) => {
    const replayId = await findOfferIntentReplay(
      tx,
      actor.tenantId,
      intent.intentId,
      intent.operation,
      digest,
      intent.reconciledByAnyHolder ? undefined : actor.userId,
    );
    if (!replayId) return null;
    const offer = await reloadOffer(tx, actor, replayId);
    await authorizeReplay(tx, offer.organization_id);
    return { result: await replay(tx, replayId) };
  };
  const inTransaction = <R>(
    work: (tx: Prisma.TransactionClient) => Promise<R>,
  ) => prisma.$transaction((tx) => refusalsWriteNothing(() => work(tx)));
  try {
    return await inTransaction(async (tx) => {
      const prior = await stored(tx);
      if (prior) return prior.result;
      const written = await write(tx, authorizer(tx));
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
    const winner = await inTransaction(stored);
    if (!winner) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
        'The offer changed while it was being written',
      );
    }
    return winner.result;
  }
}
