import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { AdmissionsLeadIntakeService } from './admissions-lead-intake.service';
import {
  AdmissionsLeadAcknowledgementDto,
  AdmissionsLeadSubmitDto,
} from './dto/admissions-lead-submit.dto';

/**
 * Pre-authentication lead capture (FR-013, FR-020). The release guard denies it
 * while FIRST_SCHOOL_PORTAL_V1 does not admit BP-LEAD-CAPTURE-001. Idempotency is by
 * the stored contact digest (a duplicate answers the same acknowledgement), so the
 * global key interceptor is skipped: no key can reveal that a lead exists. The
 * route budget is the spec's provisional 3 per hour per trusted-proxy address
 * (LB-34), plus per-contact and per-school budgets in the service.
 */
@ApiTags('Admissions')
@Controller()
@UseGuards(AdmissionsReleaseGuard)
export class AdmissionsLeadPublicController {
  constructor(private readonly intake: AdmissionsLeadIntakeService) {}

  @Public()
  @SkipIdempotency()
  @Post('public/leads')
  @HttpCode(202)
  @Throttle({ long: { ttl: 3600000, limit: 3 } })
  @AdmissionsOperation('BP-LEAD-CAPTURE-001')
  @ApiOperation({
    summary:
      'Submit one purpose-specific public lead (generic acknowledgement)',
  })
  @ApiResponse({
    status: 202,
    description: 'Accepted or already held; the body never says which',
    type: AdmissionsLeadAcknowledgementDto,
  })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED: operation not admitted',
  })
  @ApiResponse({
    status: 422,
    description: 'ADMISSIONS.LEAD.NOT_ACCEPTED: generic, names no cause',
  })
  @ApiResponse({ status: 429, description: 'Abuse budget exhausted' })
  submit(
    @Body() dto: AdmissionsLeadSubmitDto,
  ): Promise<{ readonly accepted: true }> {
    return this.intake.submit(dto);
  }
}
