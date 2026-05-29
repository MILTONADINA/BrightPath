import {
  Controller,
  Get,
  Headers,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { JobDrainService, DrainResult } from './job-drain.service';

/**
 * Internal job-queue drain endpoint.
 *
 * GET /api/v1/internal/jobs/drain — invoked by Vercel Cron (which issues GET
 * requests) to process pending durable jobs. Guarded by a shared secret:
 * Vercel auto-attaches `Authorization: Bearer <CRON_SECRET>` to cron calls, and
 * any caller must present it. Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/jobs')
export class JobQueueController {
  private readonly logger = new Logger(JobQueueController.name);

  constructor(private readonly drainService: JobDrainService) {}

  @Get('drain')
  async drain(
    @Headers('authorization') authorization?: string,
  ): Promise<DrainResult> {
    this.assertAuthorized(authorization);
    return this.drainService.drain();
  }

  /** Constant-ish bearer check against CRON_SECRET; 401 on any mismatch. */
  private assertAuthorized(authorization?: string): void {
    const secret = process.env.CRON_SECRET;
    if (!secret) {
      this.logger.error('CRON_SECRET is not configured; refusing drain.');
      throw new UnauthorizedException('Job drain is not configured');
    }

    const expected = `Bearer ${secret}`;
    if (!authorization || authorization !== expected) {
      this.logger.warn('Rejected unauthorized job drain request');
      throw new UnauthorizedException('Invalid or missing drain credentials');
    }
  }
}
