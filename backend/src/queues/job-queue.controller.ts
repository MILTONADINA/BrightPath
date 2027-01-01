import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import {
  CronOperation,
  CronOperationAdmissionGuard,
} from '../common/guards/cron-operation-admission.guard';
import { JobDrainService, DrainResult } from './job-drain.service';
import { ProvisioningCleanupService } from './provisioning-cleanup.service';
import { ProvisioningAttemptReconciliationService } from './provisioning-attempt-reconciliation.service';
import {
  BulkImportProcessorService,
  type BulkImportDrainResult,
} from '../import/bulk-import-processor.service';
import { RequestTelemetryRetention } from '../platform-performance/request-telemetry.retention';

interface JobQueueDrainResult extends DrainResult {
  bulkImports: BulkImportDrainResult;
}

/**
 * Internal job-queue drain endpoint.
 *
 * GET /api/v1/internal/jobs/drain — invoked by Vercel Cron (which issues GET
 * requests) to process pending durable jobs. Guarded by CronSecretGuard
 * (CRON_SECRET bearer). Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/jobs')
@UseGuards(CronSecretGuard, CronOperationAdmissionGuard)
export class JobQueueController {
  constructor(
    private readonly drainService: JobDrainService,
    private readonly provisioningAttempts: ProvisioningAttemptReconciliationService,
    private readonly provisioningCleanup: ProvisioningCleanupService,
    private readonly bulkImports: BulkImportProcessorService,
    private readonly telemetry: RequestTelemetryRetention,
  ) {}

  @Get('drain')
  @CronOperation('job-drain')
  async drain(): Promise<JobQueueDrainResult> {
    // Loop-until-empty within a time budget so a single cron invocation clears
    // the whole backlog (function maxDuration is 300s; default budget 50s leaves
    // ample headroom and the next minute's cron picks up anything left).
    // Concurrent crons are safe — claim() uses FOR UPDATE SKIP LOCKED.
    const budgetMs = Math.min(
      50_000,
      Math.max(1, Number(process.env.JOB_DRAIN_BUDGET_MS) || 50_000),
    );
    const batch = Math.min(
      50,
      Math.max(1, Math.trunc(Number(process.env.JOB_DRAIN_BATCH) || 50)),
    );
    // FR-006 work budget (deployment configuration; a versioned `job-drain`
    // schedule policy's max_work takes precedence when present).
    const maxWork = Math.min(
      1000,
      Math.max(1, Math.trunc(Number(process.env.JOB_DRAIN_MAX_WORK) || 1000)),
    );
    const [, result, bulkImports] = await Promise.all([
      (async () => {
        await this.provisioningAttempts.reconcilePending(batch);
        await this.provisioningCleanup.repairPending(batch);
      })(),
      this.drainService.drain(batch, { budgetMs, maxWork }),
      this.bulkImports.drain(Math.min(batch, 20), Math.min(budgetMs, 45_000)),
      // Feature 55 AC-J056-7: its own bound; it never rejects.
      this.telemetry.purge(),
    ]);
    return { ...result, bulkImports };
  }
}
