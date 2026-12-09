import { Controller, HttpCode, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import {
  ApiBody,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiConsumes,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  TertiaryFeaturePhoneAckDto,
  TertiaryFeaturePhoneCheckInDto,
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
  })
  // The signed wire message is documented with @ApiBody but not bound: the
  // handler binds no @Body (INV-SEC-008). It reads the raw bytes (app-setup
  // mounts a capped raw parser on this path) so the adapter authenticates
  // them before anything parses or validates them.
  @ApiConsumes('application/json')
  @ApiBody({ type: TertiaryFeaturePhoneCheckInDto })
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
