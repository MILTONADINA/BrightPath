import type { Prisma } from '@prisma/client';
import { participantKey } from '../video/lms-video-join.helper';
import type {
  EvidenceCorrelationState,
  LmsVideoCallbackAccount,
  MinimizedParticipationEvent,
} from '../../integrations/lms-video-webhook.helper';
import { LMS_OPERATION } from '../lms-provenance-operations';

/**
 * Feature 72 FR-003 / US-72.3 - persistence for provider participation
 * callbacks. Every query predicates tenant_id AND organization_id (Prisma
 * runs as service_role and bypasses RLS). Tables: lms_provider_sessions,
 * lms_join_grants, lms_participation_evidence (group A migration) and
 * lms_video_callback_holds (staged by this group, wiring.md).
 * Nothing here touches attendance.
 */

export type WebhookTx = Prisma.TransactionClient;

export interface CorrelatedSession {
  readonly id: string;
  readonly tenant_id: string;
  readonly organization_id: string;
  readonly lesson_id: string;
}

const scopeOf = (account: LmsVideoCallbackAccount) => ({
  tenant_id: account.tenantId,
  organization_id: account.organizationId,
});

/** True when this provider event id is already recorded or held in the account's scope. */
export async function isRecordedEvent(
  tx: WebhookTx,
  account: LmsVideoCallbackAccount,
  providerEventId: string,
): Promise<boolean> {
  const [evidence, held] = await Promise.all([
    tx.lms_participation_evidence.findFirst({
      where: { ...scopeOf(account), provider_event_id: providerEventId },
      select: { id: true },
    }),
    tx.lms_video_callback_holds.findFirst({
      where: {
        ...scopeOf(account),
        provider_account_ref: account.accountRef,
        provider_event_id: providerEventId,
      },
      select: { id: true },
    }),
  ]);
  return evidence !== null || held !== null;
}

/** The reconciled provider session for a callback, in the account's tenant and school. */
export function findCorrelatedSession(
  tx: WebhookTx,
  account: LmsVideoCallbackAccount,
  providerSessionRef: string,
): Promise<CorrelatedSession | null> {
  return tx.lms_provider_sessions.findFirst({
    where: {
      ...scopeOf(account),
      provider_account_ref: account.accountRef,
      provider_session_ref: providerSessionRef,
      reconciliation_state: 'reconciled',
    },
    select: {
      id: true,
      tenant_id: true,
      organization_id: true,
      lesson_id: true,
    },
  });
}

/** Upper bound on distinct participants scanned to resolve one opaque participant key. */
export const LMS_VIDEO_PARTICIPANT_SCAN_LIMIT = 1000;

/**
 * Resolve the provider-visible participant key (lms-video-join `participantKey`)
 * to the user who was issued a join grant for THIS session. A key no grant of
 * this session produced is a wrong correlation: null.
 */
export async function resolveParticipant(
  tx: WebhookTx,
  session: CorrelatedSession,
  participantRef: string,
): Promise<string | null> {
  const grants = await tx.lms_join_grants.findMany({
    where: {
      tenant_id: session.tenant_id,
      organization_id: session.organization_id,
      session_id: session.id,
    },
    distinct: ['participant_user_id'],
    select: { participant_user_id: true },
    orderBy: { participant_user_id: 'asc' },
    take: LMS_VIDEO_PARTICIPANT_SCAN_LIMIT,
  });
  const match = grants.find(
    (g) => participantKey(session.id, g.participant_user_id) === participantRef,
  );
  return match ? match.participant_user_id : null;
}

/** Store minimized evidence. `correlation_state` never feeds attendance. */
export function recordEvidence(
  tx: WebhookTx,
  session: CorrelatedSession,
  participantUserId: string,
  event: MinimizedParticipationEvent,
  correlationState: EvidenceCorrelationState,
): Promise<{ id: string }> {
  return tx.lms_participation_evidence.create({
    data: {
      tenant_id: session.tenant_id,
      organization_id: session.organization_id,
      session_id: session.id,
      participant_user_id: participantUserId,
      provider_event_id: event.providerEventId,
      event_kind: event.eventKind,
      occurred_at: event.occurredAt,
      correlation_state: correlationState,
      operation_id: LMS_OPERATION.videoParticipationRecord,
    },
    select: { id: true },
  });
}

/** Hold a callback whose session is not reconciled yet; never applied here. */
export function holdCallback(
  tx: WebhookTx,
  account: LmsVideoCallbackAccount,
  event: MinimizedParticipationEvent,
): Promise<{ id: string }> {
  return tx.lms_video_callback_holds.create({
    data: {
      ...scopeOf(account),
      provider_account_ref: account.accountRef,
      provider_event_id: event.providerEventId,
      provider_session_ref: event.providerSessionRef,
      claimed_lesson_id: event.lessonRef,
      participant_ref: event.participantRef,
      event_kind: event.eventKind,
      occurred_at: event.occurredAt,
      state: 'held',
      operation_id: LMS_OPERATION.videoCallbackHold,
    },
    select: { id: true },
  });
}

/** Bounded batch of holds released per reconciliation call. */
export const LMS_VIDEO_HOLD_RELEASE_BATCH = 100;

export async function heldForSession(
  tx: WebhookTx,
  account: LmsVideoCallbackAccount,
  providerSessionRef: string,
): Promise<MinimizedParticipationEvent[]> {
  const rows = await tx.lms_video_callback_holds.findMany({
    where: {
      ...scopeOf(account),
      provider_account_ref: account.accountRef,
      provider_session_ref: providerSessionRef,
      state: 'held',
    },
    orderBy: [{ occurred_at: 'asc' }, { id: 'asc' }],
    take: LMS_VIDEO_HOLD_RELEASE_BATCH,
    select: {
      provider_event_id: true,
      provider_session_ref: true,
      claimed_lesson_id: true,
      participant_ref: true,
      event_kind: true,
      occurred_at: true,
    },
  });
  return rows.map((row) => ({
    providerEventId: row.provider_event_id,
    eventKind: row.event_kind === 'join' ? 'join' : 'leave',
    providerSessionRef: row.provider_session_ref,
    lessonRef: row.claimed_lesson_id,
    participantRef: row.participant_ref,
    occurredAt: row.occurred_at,
  }));
}

export async function settleHold(
  tx: WebhookTx,
  account: LmsVideoCallbackAccount,
  providerEventId: string,
  state: 'applied' | 'rejected',
  now: Date,
): Promise<void> {
  await tx.lms_video_callback_holds.updateMany({
    where: {
      ...scopeOf(account),
      provider_account_ref: account.accountRef,
      provider_event_id: providerEventId,
      state: 'held',
    },
    data: {
      state,
      settled_at: now,
      operation_id: LMS_OPERATION.videoCallbackSettle,
    },
  });
}

/** Prisma unique violation: a concurrent delivery of the same event id won. */
export function isUniqueViolation(err: unknown): boolean {
  return (
    !!err &&
    typeof err === 'object' &&
    (err as { code?: unknown }).code === 'P2002'
  );
}
