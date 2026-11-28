import { AuditService } from '../audit/audit.service';
import { correlateCallback } from '../common/graph-lms-video-provider-policy-helper';
import type {
  LmsVideoCallbackAccount,
  LmsVideoLessonRosterSource,
  MinimizedParticipationEvent,
} from './lms-video-webhook.helper';
import {
  type CorrelatedSession,
  type WebhookTx,
  findCorrelatedSession,
  holdCallback,
  isRecordedEvent,
  recordEvidence,
  resolveParticipant,
} from '../lms/video-participation/lms-video-callback-store.helper';

export type Applied = 'accepted' | 'replay' | 'held' | 'wrong_session';

export interface LmsVideoCallbackDeps {
  readonly audit: AuditService;
  readonly roster: LmsVideoLessonRosterSource;
}

/** LmsVideoWebhookService apply/correlate steps, moved unchanged apart from the receiver. */
export async function applyCallback(
  deps: LmsVideoCallbackDeps,
  tx: WebhookTx,
  account: LmsVideoCallbackAccount,
  event: MinimizedParticipationEvent,
): Promise<Applied> {
  if (await isRecordedEvent(tx, account, event.providerEventId))
    return 'replay';
  const session = await findCorrelatedSession(
    tx,
    account,
    event.providerSessionRef,
  );
  if (!session) {
    const hold = await holdCallback(tx, account, event);
    await deps.audit.logAwait(
      {
        tenantId: account.tenantId,
        userId: null,
        action: 'CREATE',
        resourceType: 'LmsVideoCallback',
        resourceId: hold.id,
        schoolId: account.organizationId,
        changes: { outcome: 'held', event_kind: event.eventKind },
      },
      { tx },
    );
    return 'held';
  }
  return correlateAndRecord(deps, tx, session, event);
}

/** Same-tenant, same-school, same-lesson, same-session participant; then evidence. */
export async function correlateAndRecord(
  deps: LmsVideoCallbackDeps,
  tx: WebhookTx,
  session: CorrelatedSession,
  event: MinimizedParticipationEvent,
): Promise<'accepted' | 'wrong_session'> {
  const lessonMatches = session.lesson_id === event.lessonRef;
  const participant = lessonMatches
    ? await resolveParticipant(tx, session, event.participantRef)
    : null;
  const inRoster = participant
    ? await deps.roster.isCurrentParticipant(
        session.tenant_id,
        session.organization_id,
        session.lesson_id,
        participant,
      )
    : false;
  const verdict = correlateCallback({
    eventAlreadyRecorded: false,
    sessionFound: true,
    sessionMatchesClaimedLesson: lessonMatches && participant !== null,
    participantInRoster: inRoster,
  });
  // A participant who left the roster keeps minimized evidence; it never gains attendance.
  if (
    !participant ||
    (verdict !== 'accepted' && verdict !== 'participant_not_in_roster')
  ) {
    return 'wrong_session';
  }
  const row = await recordEvidence(tx, session, participant, event, verdict);
  await deps.audit.logAwait(
    {
      tenantId: session.tenant_id,
      userId: null,
      action: 'CREATE',
      resourceType: 'LmsParticipationEvidence',
      resourceId: row.id,
      schoolId: session.organization_id,
      changes: {
        outcome: 'accepted',
        event_kind: event.eventKind,
        correlation_state: verdict,
        attendance_effect: 'none',
      },
    },
    { tx },
  );
  return 'accepted';
}
