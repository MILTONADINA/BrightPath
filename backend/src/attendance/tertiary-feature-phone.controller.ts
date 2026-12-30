import { Controller, HttpCode, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  TertiaryFeaturePhoneAckDto,
  TertiaryFeaturePhoneProviderParamDto,
} from './dto/tertiary-feature-phone.dto';
import { TertiaryFeaturePhoneService } from './tertiary-feature-phone.service';
import { ProviderReceiver } from '../common/machine-route.helper';

/**
 * FR-009 provider webhook for SMS/USSD attendance check-in. Authenticated by
 * the provider adapter, not by a user session; throttled per route. With no
 * registered adapter (this release) every call gets the generic machine refusal.
 */
@ApiTags('Tertiary attendance decisions')
@Controller('integrations')
export class TertiaryFeaturePhoneController {
  constructor(private readonly checkIns: TertiaryFeaturePhoneService) {}

  @Post(':provider/attendance')
  @ProviderReceiver()
  @HttpCode(200)
  @Throttle({
    short: { limit: 5, ttl: 1_000 },
    long: { limit: 120, ttl: 60_000 },
  })
  @ApiOperation({
    summary:
      'Provider webhook: SMS/USSD attendance check-in (evidence only, never presence)',
    description:
      'Provider protocol: capped exact raw bytes are authenticated before parsing and DTO validation. No application-client JSON request DTO is published.',
  })
  // FR-009: never bind @Body before the provider authenticates the raw bytes.
  @ApiOkResponse({ type: TertiaryFeaturePhoneAckDto })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.OPERATION.DISABLED',
  })
  receive(
    @Param() params: TertiaryFeaturePhoneProviderParamDto,
    @Req() req: Request,
  ) {
    const raw: unknown = req.body;
    return this.checkIns.receive(params.provider, req.headers, raw);
  }
}
