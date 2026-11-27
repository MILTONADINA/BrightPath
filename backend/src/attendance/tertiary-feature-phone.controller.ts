import {
  Body,
  Controller,
  Headers,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  TertiaryFeaturePhoneAckDto,
  TertiaryFeaturePhoneCheckInDto,
} from './dto/tertiary-feature-phone.dto';
import { TertiaryLabelPipe } from './tertiary-label.pipe';
import { TertiaryFeaturePhoneService } from './tertiary-feature-phone.service';

/**
 * FR-009 provider webhook for SMS/USSD attendance check-in. Authenticated by
 * the provider adapter, not by a user session; throttled per route. With no
 * registered adapter (this release) every call answers the disabled response.
 */
@ApiTags('Tertiary attendance decisions')
@Controller('integrations')
export class TertiaryFeaturePhoneController {
  constructor(private readonly checkIns: TertiaryFeaturePhoneService) {}

  @Post(':provider/attendance')
  @HttpCode(200)
  @Throttle({
    short: { limit: 5, ttl: 1_000 },
    long: { limit: 120, ttl: 60_000 },
  })
  @ApiOperation({
    summary:
      'Provider webhook: SMS/USSD attendance check-in (evidence only, never presence)',
  })
  @ApiParam({ name: 'provider' })
  @ApiOkResponse({ type: TertiaryFeaturePhoneAckDto })
  @ApiNotFoundResponse({
    description: 'TERTIARY_ATTENDANCE.OPERATION.DISABLED',
  })
  receive(
    @Param('provider', TertiaryLabelPipe) provider: string,
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Body() dto: TertiaryFeaturePhoneCheckInDto,
  ) {
    return this.checkIns.receive(provider, headers, dto);
  }
}
