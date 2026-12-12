import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CatalogueOperation } from './release/release-operation.decorator';
import { ReleaseOperationGuard } from './release/release-operation.guard';
import {
  ACTIVE_RELEASE_PROFILE,
  admitOperation,
} from './release/release-operation-catalogue';
import {
  CronOperation,
  CronOperationAdmissionGuard,
} from '../common/guards/cron-operation-admission.guard';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { scheduledRunAdmitted } from '../release-authority/scheduled-run-context.helper';

export const SUBSCRIPTION_LIFECYCLE_CRON_OPERATION =
  'saas.subscription.lifecycle_cron';

/**
 * Internal scheduled-task endpoint: subscription lifecycle (expiry + dunning).
 *
 * GET /api/v1/internal/cron/subscription-lifecycle - invoked by Vercel Cron
 * hourly (CronSecretGuard / CRON_SECRET bearer) and by the host-cron CLI
 * (cli/cron-jobs.ts), which calls run() directly. Excluded from OpenAPI.
 *
 * Feature 93 (US-93.2, FR-003): the trigger is bound to its own catalogue
 * operation. Over HTTP, CronSecretGuard runs first (an unauthenticated caller
 * learns nothing about the profile), then ReleaseOperationGuard denies it in
 * every profile that does not admit the operation. Because the CLI bypasses
 * HTTP guards, run() re-checks the same admission before doing anything, so
 * no transport can fire a disabled job. Feature 95 FR-006 adds
 * CronOperationAdmissionGuard on top: both admissions must hold.
 *
 * The trigger never creates a subscription term or collection intent: renewal
 * happens only through the lifecycle renewal service, idempotent on
 * (subscription, term_no) (FR-007).
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard, ReleaseOperationGuard, CronOperationAdmissionGuard)
export class SubscriptionCronController {
  constructor(private readonly lifecycle: SubscriptionLifecycleService) {}

  @Get('subscription-lifecycle')
  @CatalogueOperation(SUBSCRIPTION_LIFECYCLE_CRON_OPERATION)
  // Feature 95 FR-006: denied unless the active profile admits it.
  @CronOperation('subscription-lifecycle')
  async run(): Promise<{ ok: true }> {
    const decision = admitOperation(
      SUBSCRIPTION_LIFECYCLE_CRON_OPERATION,
      ACTIVE_RELEASE_PROFILE,
    );
    if (!decision.admitted && !scheduledRunAdmitted('subscription-lifecycle')) {
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available.',
      );
    }
    await this.lifecycle.handleExpiration();
    return { ok: true };
  }
}
