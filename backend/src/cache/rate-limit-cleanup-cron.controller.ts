import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { DataCleanupService } from './data-cleanup.service';

/**
 * Internal scheduled-task endpoint: stale rate_limit + idempotency_keys rows.
 *
 * GET /api/v1/internal/cron/rate-limit-cleanup — invoked by Vercel Cron every
 * 5 minutes (CronSecretGuard / CRON_SECRET bearer). Replaces the unreliable
 * in-process `PostgresThrottlerStorage.maybeReap()` which only runs on warm
 * instances and can let the two tables grow unbounded.
 *
 * Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard)
export class RateLimitCleanupCronController {
  constructor(private readonly cleanup: DataCleanupService) {}

  @Get('rate-limit-cleanup')
  async run(): Promise<{ ok: true }> {
    await this.cleanup.reapExpired();
    return { ok: true };
  }
}
