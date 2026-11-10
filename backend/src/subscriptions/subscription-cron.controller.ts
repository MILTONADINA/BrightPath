import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import {
  CronOperation,
  CronOperationAdmissionGuard,
} from '../common/guards/cron-operation-admission.guard';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';

/**
 * Internal scheduled-task endpoint: subscription lifecycle (expiry + dunning).
 *
 * GET /api/v1/internal/cron/subscription-lifecycle — invoked by Vercel Cron
 * hourly (CronSecretGuard / CRON_SECRET bearer). Replaces the former in-process
 * @Cron, which does not fire on request-scoped serverless functions. Excluded
 * from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard, CronOperationAdmissionGuard)
export class SubscriptionCronController {
  constructor(private readonly lifecycle: SubscriptionLifecycleService) {}

  @Get('subscription-lifecycle')
  // Feature 95 FR-006: denied unless the active profile admits it.
  @CronOperation('subscription-lifecycle')
  async run(): Promise<{ ok: true }> {
    await this.lifecycle.handleExpiration();
    return { ok: true };
  }
}
