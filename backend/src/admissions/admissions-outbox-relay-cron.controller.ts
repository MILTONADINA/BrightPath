import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { AdmissionsOutboxRelayService } from './admissions-outbox-relay.service';
import { AdmissionsOutboxRelayCronResultDto } from './dto/admissions-cron-result.dto';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';

/**
 * Scheduled admissions notice relay (FR-021 external work, FR-004 notification
 * failure). Invoked by the platform scheduler under CRON_SECRET, like the other
 * internal cron endpoints, and excluded from the public OpenAPI surface. The
 * server clock is the only time input. The release guard denies the job while
 * the profile does not admit BP-ADMISSION-DECIDE-001, whose notices it delivers.
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard, AdmissionsReleaseGuard)
export class AdmissionsOutboxRelayCronController {
  constructor(private readonly relay: AdmissionsOutboxRelayService) {}

  @Get('admissions-notice-relay')
  @AdmissionsOperation('BP-ADMISSION-DECIDE-001')
  @ApiOkResponse({ type: AdmissionsOutboxRelayCronResultDto })
  run(): Promise<AdmissionsOutboxRelayCronResultDto> {
    return this.relay.sweep(new Date());
  }
}
