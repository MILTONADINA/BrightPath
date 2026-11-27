import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  VIDEO_SIGNALS,
  attendanceEffectOfParticipation,
  authenticateCallback,
  correlateCallback,
} from '../common/graph-lms-video-provider-policy-helper';
import {
  LMS_VIDEO_CALLBACK_ACCOUNTS,
  LMS_VIDEO_LESSON_ROSTER,
  LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES,
  type LmsVideoCallbackAccount,
  type LmsVideoCallbackAccountSource,
  type LmsVideoLessonRosterSource,
  type MinimizedParticipationEvent,
  callbackRejected,
  isWellFormedAccountRef,
  parseMinimizedEvent,
  sandboxCallbackMac,
  spendTimingPad,
} from './lms-video-webhook.helper';
import {
  type CorrelatedSession,
  type WebhookTx,
  findCorrelatedSession,
  heldForSession,
  holdCallback,
  isRecordedEvent,
  isUniqueViolation,
  recordEvidence,
  resolveParticipant,
  settleHold,
} from '../lms/video-participation/lms-video-callback-store.helper';
import type { LmsVideoWebhookAckDto } from './dto/lms-video-webhook.dto';

export interface LmsVideoWebhookDelivery {
  readonly accountRef: unknown;
  readonly rawBody: Buffer | null;
  readonly signature: string | null;
  readonly timestampSeconds: number | null;
}

type Applied = 'accepted' | 'replay' | 'held' | 'wrong_session';

/**
 * FR-003 / US-72.3: authenticated provider join/leave callbacks become
 * minimized participation evidence. Nothing here reads or writes attendance;
 * every rejection answers the one identical 401 LMS.VIDEO.CALLBACK_REJECTED.
 */
@Injectable()
export class LmsVideoWebhookService {
  private readonly logger = new Logger(LmsVideoWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(LMS_VIDEO_CALLBACK_ACCOUNTS)
    private readonly accounts: LmsVideoCallbackAccountSource,
    @Inject(LMS_VIDEO_LESSON_ROSTER)
    private readonly roster: LmsVideoLessonRosterSource,
  ) {}

  async receive(delivery: LmsVideoWebhookDelivery): Promise<LmsVideoWebhookAckDto> {
    const { rawBody, timestampSeconds } = delivery;
    const ts = timestampSeconds ?? 0;
    const bodyOk = !!rawBody && rawBody.length <= LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES;
    const account =
      bodyOk && isWellFormedAccountRef(delivery.accountRef)
        ? await this.accounts.resolve(delivery.accountRef)
        : null;
    if (!account || !account.enabled || account.accountRef !== delivery.accountRef) {
      spendTimingPad(rawBody, ts);
      return this.reject(null, 'unknown_account');
    }
    const refusal = authenticateCallback({
      rawBody,
      signature: delivery.signature,
      timestampSeconds,
      secrets: account.secrets,
      now: new Date(),
      toleranceMs: account.toleranceMs,
      mac: sandboxCallbackMac,
    });
    if (refusal === 'no_secret') spendTimingPad(rawBody, ts);
    if (refusal) return this.reject(account, refusal);
    const event = parseMinimizedEvent(rawBody as Buffer);
    if (!event) return this.reject(account, 'invalid_payload');

    let outcome: Applied;
    try {
      outcome = await this.prisma.$transaction((tx) => this.apply(tx, account, event));
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      outcome = 'replay';
    }
    if (outcome === 'wrong_session') return this.reject(account, 'wrong_session');
    this.count(outcome === 'held' ? VIDEO_SIGNALS.callbackHeld : VIDEO_SIGNALS.callbackAccepted);
    return { outcome, attendance_effect: attendanceEffectOfParticipation() };
  }

  /**
   * Release callbacks held for a provider session that has just reconciled.
   * Called by the session-reconciliation path (wiring.md); bounded per call.
   */
  async releaseHeld(account: LmsVideoCallbackAccount, providerSessionRef: string): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const session = await findCorrelatedSession(tx, account, providerSessionRef);
      if (!session) return 0;
      let applied = 0;
      for (const event of await heldForSession(tx, account, providerSessionRef)) {
        const verdict = await this.correlateAndRecord(tx, session, event);
        await settleHold(tx, account, event.providerEventId,
          verdict === 'accepted' ? 'applied' : 'rejected', new Date());
        if (verdict === 'accepted') applied += 1;
      }
      return applied;
    });
  }

  private async apply(
    tx: WebhookTx,
    account: LmsVideoCallbackAccount,
    event: MinimizedParticipationEvent,
  ): Promise<Applied> {
    if (await isRecordedEvent(tx, account, event.providerEventId)) return 'replay';
    const session = await findCorrelatedSession(tx, account, event.providerSessionRef);
    if (!session) {
      const hold = await holdCallback(tx, account, event);
      await this.audit.logAwait(
        { tenantId: account.tenantId, userId: null, action: 'CREATE',
          resourceType: 'LmsVideoCallback', resourceId: hold.id, schoolId: account.organizationId,
          changes: { outcome: 'held', event_kind: event.eventKind } },
        { tx },
      );
      return 'held';
    }
    return this.correlateAndRecord(tx, session, event);
  }

  /** Same-tenant, same-school, same-lesson, same-session participant; then evidence. */
  private async correlateAndRecord(
    tx: WebhookTx,
    session: CorrelatedSession,
    event: MinimizedParticipationEvent,
  ): Promise<'accepted' | 'wrong_session'> {
    const lessonMatches = session.lesson_id === event.lessonRef;
    const participant = lessonMatches
      ? await resolveParticipant(tx, session, event.participantRef)
      : null;
    const inRoster = participant
      ? await this.roster.isCurrentParticipant(session.tenant_id, session.organization_id, session.lesson_id, participant)
      : false;
    const verdict = correlateCallback({
      eventAlreadyRecorded: false,
      sessionFound: true,
      sessionMatchesClaimedLesson: lessonMatches && participant !== null,
      participantInRoster: inRoster,
    });
    // A participant who left the roster keeps minimized evidence; it never gains attendance.
    if (!participant || (verdict !== 'accepted' && verdict !== 'participant_not_in_roster')) {
      return 'wrong_session';
    }
    const row = await recordEvidence(tx, session, participant, event, verdict);
    await this.audit.logAwait(
      { tenantId: session.tenant_id, userId: null, action: 'CREATE',
        resourceType: 'LmsParticipationEvidence', resourceId: row.id, schoolId: session.organization_id,
        changes: { outcome: 'accepted', event_kind: event.eventKind, correlation_state: verdict, attendance_effect: 'none' } },
      { tx },
    );
    return 'accepted';
  }

  /** Count + audit (when a tenant is known) and throw the identical 401. */
  private async reject(account: LmsVideoCallbackAccount | null, reason: string): Promise<never> {
    this.count(VIDEO_SIGNALS.callbackRejected, reason);
    if (account) {
      await this.audit.logAwait({
        tenantId: account.tenantId, userId: null, action: 'CREATE', resourceType: 'LmsVideoCallback',
        schoolId: account.organizationId, changes: { outcome: 'rejected', reason },
      });
    }
    throw callbackRejected();
  }

  /** Opaque counters only: no account ref, tenant, participant or payload. */
  private count(signal: string, reason?: string): void {
    this.logger.log(JSON.stringify({ metric: signal, reason: reason ?? null }));
  }
}
