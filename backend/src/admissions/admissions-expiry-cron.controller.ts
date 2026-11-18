import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiExcludeController, ApiOkResponse } from '@nestjs/swagger';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { AdmissionsExpiryService } from './admissions-expiry.service';
import { AdmissionsExpiryCronResultDto } from './dto/admissions-cron-result.dto';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';

/**
 * Scheduled offer-expiry sweep (BP-APPLICATION-EXPIRE-001, FR-010). Invoked by the
 * platform scheduler under CRON_SECRET, like the other internal cron endpoints, and
 * excluded from the public OpenAPI surface. The server clock is the only time
 * input. The release guard denies the job while the profile does not admit it.
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard, AdmissionsReleaseGuard)
export class AdmissionsExpiryCronController {
  constructor(private readonly expiry: AdmissionsExpiryService) {}

  @Get('admissions-offer-expiry')
  @AdmissionsOperation('BP-APPLICATION-EXPIRE-001')
  @ApiOkResponse({ type: AdmissionsExpiryCronResultDto })
  run(): Promise<AdmissionsExpiryCronResultDto> {
    return this.expiry.sweepDueOffers(new Date());
  }
}
