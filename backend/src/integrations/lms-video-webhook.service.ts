import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import {
  SCHOOL_STANDING,
  type SchoolStanding,
} from '../school-standing/school-standing.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  VIDEO_SIGNALS,
  attendanceEffectOfParticipation,
  authenticateCallback,
} from '../common/graph-lms-video-provider-policy-helper';
import {
  LMS_VIDEO_CALLBACK_ACCOUNTS,
  LMS_VIDEO_LESSON_ROSTER,
  LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES,
  type LmsVideoCallbackAccount,
  type LmsVideoCallbackAccountSource,
  type LmsVideoLessonRosterSource,
  callbackRejected,
  isWellFormedAccountRef,
  parseMinimizedEvent,
  sandboxCallbackMac,
  spendTimingPad,
} from './lms-video-webhook.helper';
import {
  findCorrelatedSession,
  heldForSession,
  isUniqueViolation,
  settleHold,
} from '../lms/video-participation/lms-video-callback-store.helper';
import {
  type Applied,
  type LmsVideoCallbackDeps,
  applyCallback,
  correlateAndRecord,
} from './lms-video-webhook-apply.helper';
import type { LmsVideoWebhookAckDto } from './dto/lms-video-webhook.dto';

export interface LmsVideoWebhookDelivery {
  readonly accountRef: unknown;
  readonly rawBody: Buffer | null;
  readonly signature: string | null;
  readonly timestampSeconds: number | null;
}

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
    @Optional()
    @Inject(SCHOOL_STANDING)
    private readonly standing?: SchoolStanding,
  ) {}

  async receive(
    delivery: LmsVideoWebhookDelivery,
  ): Promise<LmsVideoWebhookAckDto> {
    const { rawBody, timestampSeconds } = delivery;
    const ts = timestampSeconds ?? 0;
    const bodyOk =
      !!rawBody && rawBody.length <= LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES;
    const account =
      bodyOk && isWellFormedAccountRef(delivery.accountRef)
        ? await this.accounts.resolve(delivery.accountRef)
        : null;
    if (
      !account ||
      !account.enabled ||
      account.accountRef !== delivery.accountRef
    ) {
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
    await this.standing?.requireSystemWrite(account.tenantId);

    let outcome: Applied;
    try {
      outcome = await this.prisma.$transaction((tx) =>
        applyCallback(this.callbackDeps(), tx, account, event),
      );
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      outcome = 'replay';
    }
    if (outcome === 'wrong_session')
      return this.reject(account, 'wrong_session');
    this.count(
      outcome === 'held'
        ? VIDEO_SIGNALS.callbackHeld
        : VIDEO_SIGNALS.callbackAccepted,
    );
    return { outcome, attendance_effect: attendanceEffectOfParticipation() };
  }

  /**
   * Release callbacks held for a provider session that has just reconciled.
   * Called by the session-reconciliation path (wiring.md); bounded per call.
   */
  async releaseHeld(
    account: LmsVideoCallbackAccount,
    providerSessionRef: string,
  ): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const session = await findCorrelatedSession(
        tx,
        account,
        providerSessionRef,
      );
      if (!session) return 0;
      let applied = 0;
      for (const event of await heldForSession(
        tx,
        account,
        providerSessionRef,
      )) {
        const verdict = await correlateAndRecord(
          this.callbackDeps(),
          tx,
          session,
          event,
        );
        await settleHold(
          tx,
          account,
          event.providerEventId,
          verdict === 'accepted' ? 'applied' : 'rejected',
          new Date(),
        );
        if (verdict === 'accepted') applied += 1;
      }
      return applied;
    });
  }

  private callbackDeps(): LmsVideoCallbackDeps {
    return { audit: this.audit, roster: this.roster };
  }

  /** Count + audit (when a tenant is known) and throw the identical 401. */
  private async reject(
    account: LmsVideoCallbackAccount | null,
    reason: string,
  ): Promise<never> {
    this.count(VIDEO_SIGNALS.callbackRejected, reason);
    if (account) {
      await this.audit.logAwait({
        tenantId: account.tenantId,
        userId: null,
        action: 'CREATE',
        resourceType: 'LmsVideoCallback',
        schoolId: account.organizationId,
        changes: { outcome: 'rejected', reason },
      });
    }
    throw callbackRejected();
  }

  /** Opaque counters only: no account ref, tenant, participant or payload. */
  private count(signal: string, reason?: string): void {
    this.logger.log(JSON.stringify({ metric: signal, reason: reason ?? null }));
  }
}
