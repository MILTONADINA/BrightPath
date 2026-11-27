import type { Logger } from '@nestjs/common';
import type { AuditService } from '../../audit/audit.service';
import type { LmsVideoCallbackAccount } from '../../integrations/lms-video-webhook.helper';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * Feature 72 FR-003 / US-72.3, Failure Modes row "Webhook replay or reorder:
 * idempotent application; held until the session exists".
 *
 * A provider callback that arrives before its session reconciles is held by
 * LmsVideoWebhookService. When the FR-002 scheduling reconcile path observes a
 * session in `reconciled`, the holds for that exact provider session are
 * released (re-correlated and applied, or rejected) through
 * LmsVideoWebhookService.releaseHeld.
 *
 * Release is best-effort relative to scheduling: a release failure never turns
 * the reconciled session into a failure, never touches the provider adapter
 * (so it can never create another room), and leaves the holds in state
 * `held`. The failure is recorded (audit row + opaque counter) and the release
 * is retried by the next reconcile pass for the same session, because every
 * pass that observes `reconciled` calls this again; releaseHeld is idempotent
 * (only `held` rows are read, settleHold compare-and-sets on `held`, evidence
 * is unique by provider event id).
 */

/** The one method this path needs from LmsVideoWebhookService. */
export interface LmsVideoHeldCallbackReleaser {
  releaseHeld(
    account: LmsVideoCallbackAccount,
    providerSessionRef: string,
  ): Promise<number>;
}

/** Opaque counters (no tenant, account ref, session ref or participant). */
export const LMS_VIDEO_RELEASE_SIGNALS = {
  released: 'video_callback_held_released_total',
  releaseRetry: 'video_callback_held_release_retry_total',
} as const;

export interface ReconciledSessionScope {
  readonly id: string;
  readonly tenant_id: string;
  readonly organization_id: string;
}

/**
 * Server-derived release projection of the callback account: tenant, school
 * and provider account come only from the reconciled session row, never from
 * a client or a callback. Holds were authenticated when received, so no
 * secret is loaded here (secrets stay in custody); `enabled` is not consulted
 * by releaseHeld.
 */
export function releaseAccountFor(row: {
  tenant_id: string;
  organization_id: string;
  provider_account_ref: string;
}): LmsVideoCallbackAccount {
  return {
    tenantId: row.tenant_id,
    organizationId: row.organization_id,
    accountRef: row.provider_account_ref,
    enabled: true,
    secrets: null,
  };
}

/**
 * Release held callbacks for one session that the reconcile path observed as
 * `reconciled`. Never throws. Returns the number of callbacks applied, or
 * null when the release failed and was recorded for retry.
 */
export async function releaseHeldAfterReconcile(
  prisma: PrismaService,
  audit: AuditService,
  releaser: LmsVideoHeldCallbackReleaser,
  logger: Logger,
  session: ReconciledSessionScope,
): Promise<number | null> {
  try {
    // Re-read: the caller's row predates the provider call that set the ref.
    const row = await prisma.lms_provider_sessions.findFirst({
      where: {
        id: session.id,
        tenant_id: session.tenant_id,
        organization_id: session.organization_id,
        reconciliation_state: 'reconciled',
      },
      select: {
        tenant_id: true,
        organization_id: true,
        provider_account_ref: true,
        provider_session_ref: true,
      },
    });
    if (!row?.provider_session_ref) return 0;
    const applied = await releaser.releaseHeld(
      releaseAccountFor(row),
      row.provider_session_ref,
    );
    if (applied > 0) {
      logger.log(
        JSON.stringify({
          metric: LMS_VIDEO_RELEASE_SIGNALS.released,
          count: applied,
        }),
      );
    }
    return applied;
  } catch {
    recordReleaseRetry(audit, logger, session);
    return null;
  }
}

/** The failure record: no error text, payload, account or provider identifiers. */
function recordReleaseRetry(
  audit: AuditService,
  logger: Logger,
  session: ReconciledSessionScope,
): void {
  logger.warn(
    JSON.stringify({
      metric: LMS_VIDEO_RELEASE_SIGNALS.releaseRetry,
      reason: 'release_failed',
    }),
  );
  try {
    audit.log({
      tenantId: session.tenant_id,
      userId: null,
      action: 'UPDATE',
      resourceType: 'LmsProviderSession',
      resourceId: session.id,
      schoolId: session.organization_id,
      changes: {
        event: 'held_callback_release_failed',
        retry: 'next_reconcile_pass',
      },
    });
  } catch {
    // audit.log is fire-and-forget; a synchronous throw must not fail scheduling.
  }
}
