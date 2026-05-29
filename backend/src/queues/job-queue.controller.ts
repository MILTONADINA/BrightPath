import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { JobDrainService, DrainResult } from './job-drain.service';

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
  constructor(private readonly drainService: JobDrainService) {}

  @Get('drain')
  drain(): Promise<DrainResult> {
    return this.drainService.drain();
  }
}
