import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PaymentCleanupCoreService } from './payment-cleanup-core.service';

/**
 * Internal scheduled-task endpoint: stale-PENDING-payment cleanup.
 *
 * GET /api/v1/internal/cron/payment-cleanup — invoked by Vercel Cron every
 * 5 minutes (CronSecretGuard / CRON_SECRET bearer). Replaces the former
 * in-process @Cron, which does not fire on request-scoped serverless functions.
 * Excluded from the public OpenAPI surface.
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard)
export class PaymentCleanupCronController {
  constructor(private readonly cleanup: PaymentCleanupCoreService) {}

  @Get('payment-cleanup')
  async run(): Promise<{ ok: true }> {
    await this.cleanup.handleStalePendingPayments();
    return { ok: true };
  }
}
