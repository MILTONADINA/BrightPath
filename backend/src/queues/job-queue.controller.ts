import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { JobDrainService, DrainResult } from './job-drain.service';
import { ProvisioningCleanupService } from './provisioning-cleanup.service';
import { ProvisioningAttemptReconciliationService } from './provisioning-attempt-reconciliation.service';

/**
 * Internal job-queue drain endpoint.
 *
 * GET /api/v1/internal/jobs/drain — invoked by Vercel Cron (which issues GET
 * requests) to process pending durable jobs. Guarded by CronSecretGuard
 * (CRON_SECRET bearer). Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/jobs')
@UseGuards(CronSecretGuard)
export class JobQueueController {
  constructor(
    private readonly drainService: JobDrainService,
    private readonly provisioningAttempts: ProvisioningAttemptReconciliationService,
    private readonly provisioningCleanup: ProvisioningCleanupService,
  ) {}

  @Get('drain')
  async drain(): Promise<DrainResult> {
    // Loop-until-empty within a time budget so a single cron invocation clears
    // the whole backlog (function maxDuration is 300s; default budget 50s leaves
    // ample headroom and the next minute's cron picks up anything left).
    // Concurrent crons are safe — claim() uses FOR UPDATE SKIP LOCKED.
    const budgetMs = Number(process.env.JOB_DRAIN_BUDGET_MS ?? 50_000);
    const batch = Number(process.env.JOB_DRAIN_BATCH ?? 50);
    const [, result] = await Promise.all([
      (async () => {
        await this.provisioningAttempts.reconcilePending(batch);
        await this.provisioningCleanup.repairPending(batch);
      })(),
      this.drainService.drain(batch, { budgetMs }),
    ]);
    return result;
  }
}
