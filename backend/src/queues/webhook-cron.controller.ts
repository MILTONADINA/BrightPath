import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { isWebhookFeatureAdmitted } from '../integrations/webhook-admission.guard';
import { WebhookProcessor } from './processors/webhook.processor';
import { WebhookRetentionService } from './webhook-retention.service';
import {
  runWebhookCron,
  webhookCronOptionsFromEnv,
  type WebhookCronResult,
} from './webhook-cron.helper';
import { WebhookCronDrainResultDto } from './dto/queue-cron-response.dto';

/**
 * Feature 76 FR-006 / FR-008 / US-76.2: internal webhook outbox drain.
 *
 * GET /api/v1/internal/webhooks/drain — intended to be invoked by an external
 * scheduler (Vercel Cron issues GET requests). No vercel.json cron entry is
 * registered yet: hosting setup is deferred, so scheduling this route is an
 * operations step at activation time. Guarded by CronSecretGuard (CRON_SECRET
 * bearer, fail-closed) and excluded from the public OpenAPI surface.
 *
 * Deny by default (FR-001): while `isWebhookFeatureAdmitted()` is false the
 * route performs no delivery, lease reclaim or purge effect and returns a
 * not-admitted result. When admitted it runs the leased worker (which also
 * reclaims expired leases) in a time-budgeted loop, then the policy-driven
 * retention purge.
 *
 * Tenant-deletion purge (`WebhookRetentionService.purgeTenant`) is deliberately
 * NOT exposed here or on any HTTP route. OPEN QUESTION (FR-008, runbook "purge
 * on tenant deletion"): no tenant-deletion flow exists in the codebase, so who
 * triggers the tenant purge, and from which authorized control-plane
 * operation, is undecided.
 */
@ApiExcludeController()
@Controller('internal/webhooks')
@UseGuards(CronSecretGuard)
export class WebhookCronController {
  constructor(
    private readonly processor: WebhookProcessor,
    private readonly retention: WebhookRetentionService,
  ) {}

  @Get('drain')
  @ApiOkResponse({ type: WebhookCronDrainResultDto })
  async drain(): Promise<WebhookCronResult> {
    return runWebhookCron(
      () => isWebhookFeatureAdmitted(),
      this.processor,
      this.retention,
      webhookCronOptionsFromEnv(),
    );
  }
}
