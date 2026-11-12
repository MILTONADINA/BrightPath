import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { RespondWaitlistOfferDto } from './dto/tertiary-waitlist.dto';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import { resolveLearnerAccess } from './university-learner-access.helper';
import { TertiaryWaitlistNotifier } from './university-waitlist-notifier';
import {
  requireWaitlistScope,
  waitlistEligibility,
  waitlistPolicy,
} from './university-waitlist.helper';
import {
  answeredResult,
  closeOffer,
  notifyReoffer,
  planOfferResponse,
  reofferReleasedSeat,
  waitlistError,
  type OfferRow,
  type WaitlistResponseResult,
} from './university-waitlist-response.helper';

export type { WaitlistResponseResult } from './university-waitlist-response.helper';

type Outcome =
  | { kind: 'answered'; result: WaitlistResponseResult }
  | { kind: 'expired'; offerId: string; expiresAt: string };
type Reoffer = { studentId: string; expiresAt: Date; offeringId: string };

/**
 * UniversityWaitlistResponseService — FR-015 / US-88.7 / BP-BLUEPRINT-0509-001.
 * The offered learner, or a waitlist capability holder for the school, accepts or
 * declines one open offer, idempotent by intent_id, in one Serializable
 * transaction. Accept records acceptance only (eligibility is re-checked and a
 * change refuses with no write); enrolment happens only through the add
 * transition. Decline or expiry closes the offer and re-offers the seat to the next
 * eligible position. An expired offer is closed, its position returns to waiting
 * and the response is refused with a typed code after the closure commits.
 * Appeal is policy-defined and no appeal policy exists, so no appeal path exists.
 */
@Injectable()
export class UniversityWaitlistResponseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
    private readonly notifier: TertiaryWaitlistNotifier,
  ) {}

  async respond(
    context: UniversityAuthorizationContext,
    offerId: string,
    dto: RespondWaitlistOfferDto,
  ): Promise<WaitlistResponseResult> {
    const reoffers: Reoffer[] = [];
    let outcome: Outcome;
    try {
      outcome = await this.prisma.$transaction(
        (tx) => this.respondIn(tx, context, offerId, dto, reoffers),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw waitlistError(
          ErrorCode.TERTIARY_WAITLIST_RESPONSE_CHANGED_CONCURRENTLY,
          'The waitlist changed concurrently; retry to see the offer',
        );
      }
      throw error;
    }
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: dto.organization_id,
    };
    for (const next of reoffers) {
      await notifyReoffer(this.prisma, this.notifier, leaf, next);
    }
    if (outcome.kind === 'expired') {
      throw waitlistError(
        ErrorCode.TERTIARY_WAITLIST_OFFER_EXPIRED,
        'The offer expired before the response; the position is waiting again',
        { offer_id: outcome.offerId, expires_at: outcome.expiresAt },
      );
    }
    return outcome.result;
  }

  private async respondIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    offerId: string,
    dto: RespondWaitlistOfferDto,
    reoffers: Reoffer[],
  ): Promise<Outcome> {
    reoffers.length = 0;
    requireWaitlistScope(context, dto.organization_id);
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: dto.organization_id,
    };
    const offer = (await tx.tertiary_waitlist_offers.findFirst({
      where: { ...leaf, id: offerId },
    })) as OfferRow | null;
    if (!offer) {
      throw waitlistError(
        ErrorCode.TERTIARY_WAITLIST_OFFER_NOT_FOUND,
        'No such waitlist offer in this school',
      );
    }
    await resolveLearnerAccess(
      tx,
      this.grants,
      context,
      { organization_id: dto.organization_id, student_id: offer.student_id },
      'TERTIARY_WAITLIST_MANAGE',
      'WAITLIST_RESPONSE_AUTHORITY_REFUSED',
    );
    const reused = await tx.tertiary_waitlist_offers.findFirst({
      where: { ...leaf, response_intent_id: dto.intent_id },
      select: { id: true },
    });
    if (reused && reused.id !== offer.id) {
      throw waitlistError(
        ErrorCode.TERTIARY_WAITLIST_RESPONSE_INTENT_REUSED,
        'intent_id was already used for a different offer',
      );
    }
    const now = new Date();
    const plan = planOfferResponse(offer, dto.intent_id, dto.decision, now);
    const expired: Outcome = {
      kind: 'expired',
      offerId: offer.id,
      expiresAt: offer.expires_at.toISOString(),
    };
    if (plan.kind === 'refuse') throw waitlistError(plan.code, plan.message);
    if (plan.kind === 'replay_expired') return expired;
    if (plan.kind === 'replay') {
      const result = await answeredResult(tx, leaf, offer, plan.status, true);
      return { kind: 'answered', result };
    }
    const policy = await waitlistPolicy(tx, leaf, offer.offering_id, now);
    const close = { intentId: dto.intent_id, now };
    const reoffer = async () => {
      const next = await reofferReleasedSeat(
        tx,
        context,
        leaf,
        offer,
        policy,
        now,
      );
      if (next) reoffers.push({ ...next, offeringId: offer.offering_id });
    };
    if (plan.kind === 'expire') {
      await closeOffer(tx, context, leaf, offer, {
        ...close,
        status: 'expired',
        positionStatus: 'waiting',
      });
      await reoffer();
      return expired;
    }
    if (plan.status === 'accepted') {
      const eligible = await waitlistEligibility(
        tx,
        leaf,
        offer.offering_id,
        policy.programmeKey,
        [{ student_id: offer.student_id, status: 'waiting' }],
      );
      if (eligible.get(offer.student_id) !== true) {
        throw waitlistError(
          ErrorCode.TERTIARY_WAITLIST_ELIGIBILITY_CHANGED,
          'The learner is no longer eligible for this offer; nothing was recorded',
        );
      }
    }
    await closeOffer(tx, context, leaf, offer, {
      ...close,
      status: plan.status,
      positionStatus: plan.status,
    });
    if (plan.status === 'declined') await reoffer();
    const stored = { ...offer, responded_at: now };
    const result = await answeredResult(tx, leaf, stored, plan.status, false);
    return { kind: 'answered', result };
  }
}
