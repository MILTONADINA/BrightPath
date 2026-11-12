import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { TertiaryNoticeDispatchService } from './tertiary-notice-dispatch.service';

/**
 * FR-003 scheduled dispatch of queued tertiary advisory notices. Internal
 * host-cron transport only (CronSecretGuard, excluded from OpenAPI); takes no
 * input. With no provider adapter registered every admitted delivery denies.
 * A deployment without the feature-86 migration skips instead of failing.
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard)
export class TertiaryNoticeDispatchCronController {
  constructor(private readonly dispatch: TertiaryNoticeDispatchService) {}

  @Get('tertiary-notice-dispatch')
  async run() {
    try {
      return { ok: true as const, ...(await this.dispatch.dispatchDue()) };
    } catch (error) {
      if (error instanceof PendingMigrationException) {
        return { ok: true as const, skipped: 'schema_pending' as const };
      }
      throw error;
    }
  }
}
