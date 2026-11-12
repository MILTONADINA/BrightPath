import type { Prisma } from '@prisma/client';
import { offerReleasedSeat } from '../academic/tertiary-registration.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { WaitlistOfferDecision } from './dto/tertiary-waitlist.dto';
import type { TertiaryWaitlistNotifier } from './university-waitlist-notifier';
import {
  waitlistEligibility,
  writeWaitlistOffer,
} from './university-waitlist.helper';

/**
 * FR-015 / US-88.7 (BP-BLUEPRINT-0509-001) waitlist offer response and expiry.
 * An offer is open while it is offered or notification_pending and its expiry
 * instant has not passed (expires_at is an absolute timestamptz, so the school
 * timezone cannot move the boundary). A response enrols nobody and reserves
 * nothing. Decline or expiry closes the offer and the released seat goes to the
 * next eligible position through the same bounded offer rule; a learner is
 * offered a given release at most once, and every other position is untouched.
 */
type Leaf = { tenant_id: string; organization_id: string };

export const OPEN_OFFER_STATUSES = ['offered', 'notification_pending'] as const;
/** At most one of these per release (partial unique index in the migration). */
export const CURRENT_OFFER_STATUSES = [
  'offered',
  'notification_pending',
  'accepted',
] as const;

export interface OfferRow {
  id: string;
  offering_id: string;
  student_id: string;
  release_id: string;
  status: string;
  expires_at: Date;
  responded_at: Date | null;
  response_intent_id: string | null;
}

export type ResponsePlan =
  | { kind: 'replay'; status: 'accepted' | 'declined' }
  | { kind: 'replay_expired' }
  | { kind: 'expire' }
  | { kind: 'respond'; status: 'accepted' | 'declined' }
  | { kind: 'refuse'; code: ErrorCode; message: string };

/**
 * Pure: what a response intent does to one offer at one instant. A same-intent
 * replay returns the stored answer; a closed offer refuses; an open offer past
 * its expiry is expired (and the response refused); otherwise it is answered.
 */
export function planOfferResponse(
  offer: OfferRow,
  intentId: string,
  decision: WaitlistOfferDecision,
  now: Date,
): ResponsePlan {
  if (offer.response_intent_id === intentId) {
    if (offer.status === 'expired') return { kind: 'replay_expired' };
    const stored = offer.status === 'accepted' ? 'accepted' : 'declined';
    if (stored !== (decision === 'accept' ? 'accepted' : 'declined')) {
      return {
        kind: 'refuse',
        code: ErrorCode.TERTIARY_WAITLIST_RESPONSE_INTENT_REUSED,
        message: 'intent_id was already used for a different response',
      };
    }
    return { kind: 'replay', status: stored };
  }
  if (offer.status === 'expired') {
    return {
      kind: 'refuse',
      code: ErrorCode.TERTIARY_WAITLIST_OFFER_EXPIRED,
      message: 'The offer has expired',
    };
  }
  if (!(OPEN_OFFER_STATUSES as readonly string[]).includes(offer.status)) {
    return {
      kind: 'refuse',
      code: ErrorCode.TERTIARY_WAITLIST_OFFER_ALREADY_RESPONDED,
      message: 'The offer was already answered',
    };
  }
  if (now.getTime() >= offer.expires_at.getTime()) return { kind: 'expire' };
  return {
    kind: 'respond',
    status: decision === 'accept' ? 'accepted' : 'declined',
  };
}

export function waitlistError(
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): DomainException {
  return new DomainException(code, message, details);
}

/**
 * Closes one open offer with a guarded update (only while still open), sets the
 * offeree's position and writes the audit row, all in the caller's transaction.
 * A lost race updates nothing and refuses as a concurrent change.
 */
export async function closeOffer(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  leaf: Leaf,
  offer: OfferRow,
  close: {
    status: 'accepted' | 'declined' | 'expired';
    positionStatus: 'accepted' | 'declined' | 'waiting';
    intentId: string;
    now: Date;
  },
): Promise<void> {
  const updated = await tx.tertiary_waitlist_offers.updateMany({
    where: {
      ...leaf,
      id: offer.id,
      status: { in: [...OPEN_OFFER_STATUSES] },
      response_intent_id: null,
    },
    data: {
      status: close.status,
      responded_at: close.now,
      response_intent_id: close.intentId,
      responded_by: context.userId,
    },
  });
  if (updated.count !== 1) {
    throw waitlistError(
      ErrorCode.TERTIARY_WAITLIST_RESPONSE_CHANGED_CONCURRENTLY,
      'The offer changed concurrently; retry to see its state',
    );
  }
  // Only the offeree's own position moves; every other position keeps its place.
  await tx.tertiary_waitlist_positions.updateMany({
    where: {
      ...leaf,
      offering_id: offer.offering_id,
      student_id: offer.student_id,
      status: 'offered',
    },
    data: { status: close.positionStatus },
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: leaf.tenant_id,
      user_id: context.userId,
      action: `tertiary.waitlist.offer_${close.status}`,
      resource_type: 'tertiary_waitlist_offer',
      resource_id: offer.id,
      school_id: leaf.organization_id,
      changes: {
        offering_id: offer.offering_id,
        release_id: offer.release_id,
        position_status: close.positionStatus,
        enrolled: false,
        reserved: false,
      },
      status: 'success',
    },
  });
}

/**
 * Re-offers a released seat after a decline or expiry through the bounded offer
 * rule: at most one current offer per release, never to a learner who already had
 * an offer for this release, only to an eligible waiting position. Returns the new
 * offeree so the caller notifies after commit, or null when nobody is eligible.
 */
export async function reofferReleasedSeat(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  leaf: Leaf,
  offer: OfferRow,
  policy: { programmeKey: string; offerExpiryHours: number },
  now: Date,
): Promise<{ studentId: string; expiresAt: Date } | null> {
  const [positions, releaseOffers] = await Promise.all([
    tx.tertiary_waitlist_positions.findMany({
      where: { ...leaf, offering_id: offer.offering_id },
      orderBy: { rank: 'asc' },
      take: 500,
    }),
    tx.tertiary_waitlist_offers.findMany({
      where: {
        ...leaf,
        offering_id: offer.offering_id,
        release_id: offer.release_id,
      },
    }),
  ]);
  const alreadyOffered = new Set(releaseOffers.map((o) => o.student_id));
  const candidates = positions.filter((p) => !alreadyOffered.has(p.student_id));
  const eligibility = await waitlistEligibility(
    tx,
    leaf,
    offer.offering_id,
    policy.programmeKey,
    candidates,
  );
  const expiresAt = new Date(
    now.getTime() + policy.offerExpiryHours * 3_600_000,
  );
  const verdict = offerReleasedSeat({
    releaseId: offer.release_id,
    offeringId: offer.offering_id,
    positions: candidates.map((p) => ({
      learnerId: p.student_id,
      rank: p.rank,
      eligible: eligibility.get(p.student_id) === true,
    })),
    existingOffers: releaseOffers
      .filter((o) =>
        (CURRENT_OFFER_STATUSES as readonly string[]).includes(o.status),
      )
      .map((o) => ({
        releaseId: o.release_id,
        offeringId: o.offering_id,
        learnerId: o.student_id,
        status: o.status as 'offered' | 'notification_pending',
        expiresAt: o.expires_at.toISOString(),
      })),
    expiresAt: expiresAt.toISOString(),
    notificationOk: false,
  });
  if (!verdict.offer || verdict.replayed) return null;
  await writeWaitlistOffer(
    tx,
    context,
    {
      organization_id: leaf.organization_id,
      offering_id: offer.offering_id,
      release_id: offer.release_id,
    },
    {
      studentId: verdict.offer.learnerId,
      status: verdict.offer.status,
      expiresAt,
      remaining: verdict.remainingLearners.length,
    },
  );
  return { studentId: verdict.offer.learnerId, expiresAt };
}

export interface WaitlistResponseResult {
  status: 'accepted' | 'declined';
  replayed: boolean;
  offer_id: string;
  offering_id: string;
  responded_at: string;
  expires_at: string;
  seat_reoffered: boolean;
  enrolled: false;
  reserved: false;
}

/**
 * The answered result. seat_reoffered says only whether a current successor offer
 * exists for the release; the next learner is never disclosed to the responder.
 */
export async function answeredResult(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  offer: OfferRow,
  status: 'accepted' | 'declined',
  replayed: boolean,
): Promise<WaitlistResponseResult> {
  const successors =
    status === 'declined'
      ? await tx.tertiary_waitlist_offers.count({
          where: {
            ...leaf,
            release_id: offer.release_id,
            status: { in: [...CURRENT_OFFER_STATUSES] },
          },
        })
      : 0;
  return {
    status,
    replayed,
    offer_id: offer.id,
    offering_id: offer.offering_id,
    responded_at: (offer.responded_at ?? new Date()).toISOString(),
    expires_at: offer.expires_at.toISOString(),
    seat_reoffered: successors > 0,
    enrolled: false,
    reserved: false,
  };
}

/**
 * After commit: tell the next offeree through the notifier adapter. Only a
 * delivered notification moves the offer from notification_pending to offered; a
 * failure leaves it pending and every position in place.
 */
export async function notifyReoffer(
  prisma: Prisma.TransactionClient,
  notifier: TertiaryWaitlistNotifier,
  leaf: Leaf,
  next: { studentId: string; expiresAt: Date; offeringId: string },
): Promise<void> {
  const delivered = await notifier.notify({
    offeringId: next.offeringId,
    studentId: next.studentId,
    expiresAt: next.expiresAt.toISOString(),
  });
  if (!delivered) return;
  await prisma.tertiary_waitlist_offers.updateMany({
    where: {
      ...leaf,
      offering_id: next.offeringId,
      student_id: next.studentId,
      status: 'notification_pending',
    },
    data: { status: 'offered' },
  });
}
