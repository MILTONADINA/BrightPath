import { Prisma } from '@prisma/client';
import {
  AdmissionsChannelOutcome,
  AdmissionsChannelResult,
} from './admissions-notification-channel.adapter';
import {
  composeAdmissionNotice,
  AdmissionNotice,
  NoticeOfferInput,
} from './admissions-notice-composer.helper';

/** Outbox events that carry an applicant-facing notice, by aggregate type. */
export const NOTICE_EVENTS: Readonly<Record<string, string>> = {
  ADMISSION_DECISION_RECORDED: 'AdmissionDecision',
  ADMISSION_OFFER_ISSUED: 'AdmissionOffer',
};
export const NOTICE_EVENT_TYPES = Object.keys(NOTICE_EVENTS);

/** Undelivered states a relay may attempt again. DELIVERED never reopens. */
export const RETRYABLE_STATES = ['PENDING', 'FAILED', 'INDETERMINATE'];

/** A fact stops being retried after this many attempts; it stays FAILED, visible. */
export const MAX_ATTEMPTS = 5;
export const RELAY_BATCH = 100;

export interface RelayRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  event_type: string;
  aggregate_type: string;
  aggregate_id: string;
  attempts: number;
}

export interface ChannelAttempt extends AdmissionsChannelResult {
  channel: string;
}

/**
 * The fact's overall outcome for this attempt: DELIVERED only when no channel
 * still lacks a delivery; any unconfirmed channel makes it INDETERMINATE; else
 * FAILED. No result at all (every channel already delivered) is DELIVERED.
 */
export function overallOutcome(
  attempts: readonly ChannelAttempt[],
): AdmissionsChannelOutcome {
  if (attempts.some((entry) => entry.outcome === 'INDETERMINATE')) {
    return 'INDETERMINATE';
  }
  if (attempts.some((entry) => entry.outcome === 'FAILED')) return 'FAILED';
  return 'DELIVERED';
}

type NoticeReader = Pick<
  Prisma.TransactionClient,
  'admission_decisions' | 'admission_offers'
>;

const OFFER_SELECT = {
  id: true,
  application_id: true,
  decision_id: true,
  offer_version: true,
  offer_state: true,
  expires_at: true,
  local_deadline: true,
} as const;

/**
 * Compose the notice for one outbox fact from the CURRENT rows, every read
 * predicated on the fact's tenant and school. Null when the subject is gone or
 * the event is not a notice event (the relay then records SUBJECT_NOT_FOUND).
 */
export async function composeNoticeFor(
  prisma: NoticeReader,
  row: RelayRow,
  timezone: string,
): Promise<AdmissionNotice | null> {
  const scope = {
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
  };
  let decisionId: string;
  let eventOfferVersion: number | null = null;
  if (row.aggregate_type === 'AdmissionDecision') {
    decisionId = row.aggregate_id;
  } else if (row.aggregate_type === 'AdmissionOffer') {
    const offer = await prisma.admission_offers.findFirst({
      where: { ...scope, id: row.aggregate_id },
      select: OFFER_SELECT,
    });
    if (!offer) return null;
    decisionId = offer.decision_id;
    eventOfferVersion = offer.offer_version;
  } else {
    return null;
  }
  const decision = await prisma.admission_decisions.findFirst({
    where: { ...scope, id: decisionId },
    select: {
      id: true,
      application_id: true,
      outcome: true,
      decision_version: true,
    },
  });
  if (!decision) return null;
  const current = await prisma.admission_offers.findFirst({
    where: { ...scope, application_id: decision.application_id },
    orderBy: { offer_version: 'desc' },
    select: OFFER_SELECT,
  });
  return composeAdmissionNotice({
    kind: row.aggregate_type === 'AdmissionOffer' ? 'OFFER' : 'DECISION',
    decision,
    currentOffer: (current as NoticeOfferInput | null) ?? null,
    eventOfferVersion,
    timezone,
  });
}

/**
 * Record one attempt: one row per channel, the fact's delivery state for this
 * attempt number (compare-and-set, so a slower duplicate relay changes nothing)
 * and, for a decision, only its notice_state. The decision itself is never
 * changed and no new decision is issued. INDETERMINATE leaves notice_state as is.
 */
export async function recordAttemptInTx(
  tx: Pick<
    Prisma.TransactionClient,
    | 'admission_notice_delivery_attempts'
    | 'admission_outbox'
    | 'admission_decisions'
  >,
  row: RelayRow,
  attemptNo: number,
  attempts: readonly ChannelAttempt[],
  overall: AdmissionsChannelOutcome,
  now: Date,
): Promise<void> {
  const scope = {
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
  };
  for (const entry of attempts) {
    await tx.admission_notice_delivery_attempts.create({
      data: {
        ...scope,
        outbox_id: row.id,
        attempt_no: attemptNo,
        channel: entry.channel,
        outcome: entry.outcome,
        failure_code: entry.failure_code,
        attempted_at: now,
      },
    });
  }
  await tx.admission_outbox.updateMany({
    where: {
      ...scope,
      id: row.id,
      attempts: attemptNo,
      delivery_state: { in: RETRYABLE_STATES },
    },
    data: {
      delivery_state: overall,
      delivered_at: overall === 'DELIVERED' ? now : null,
    },
  });
  if (
    row.aggregate_type === 'AdmissionDecision' &&
    overall !== 'INDETERMINATE'
  ) {
    await tx.admission_decisions.updateMany({
      where: {
        ...scope,
        id: row.aggregate_id,
        notice_state: { not: 'DELIVERED' },
      },
      data: { notice_state: overall },
    });
  }
}
