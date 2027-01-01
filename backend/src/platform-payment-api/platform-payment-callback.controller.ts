import {
  Controller,
  HttpCode,
  Post,
  Query,
  Req,
  type RawBodyRequest,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import { Public } from '../auth/public.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  MpesaPlatformCallbackQueryDto,
  PlatformCallbackAckDto,
} from './dto/platform-payment.dto';
import { PlatformPaymentCallbackService } from './platform-payment-callback.service';

/** The exact bytes; a parsed body is never accepted. */
function rawBytes(req: RawBodyRequest<Request>): Buffer {
  const body: unknown = req.body;
  return Buffer.isBuffer(body) ? body : (req.rawBody ?? Buffer.alloc(0));
}

/**
 * No user session: the sender is proven by its signature or callback secret
 * before anything is read or written. Replay safety is the journal's event id,
 * so the client-header idempotency store is skipped.
 */
@ApiTags('Platform Payments')
@Controller('platform-payments/callbacks')
export class PlatformPaymentCallbackController {
  constructor(private readonly callbacks: PlatformPaymentCallbackService) {}

  @ProjectResponseOnto(PlatformCallbackAckDto)
  @Post('mpesa')
  @HttpCode(200)
  @Public()
  @AllowWithoutMfa()
  @SkipSubscription()
  @SkipIdempotency()
  @Throttle({ medium: { ttl: 10000, limit: 60 } })
  @ApiConsumes('application/json')
  @ApiOperation({ summary: 'Accept one M-Pesa platform payment callback' })
  @ApiOkResponse({ type: PlatformCallbackAckDto })
  @ApiServiceUnavailableResponse({ description: 'Retry later' })
  mpesa(
    @Query() query: MpesaPlatformCallbackQueryDto,
    @Req() req: RawBodyRequest<Request>,
  ) {
    return this.callbacks.receive(
      'mpesa',
      rawBytes(req),
      query.s,
      query.correlation,
    );
  }

  @ProjectResponseOnto(PlatformCallbackAckDto)
  @Post('stripe')
  @HttpCode(200)
  @Public()
  @AllowWithoutMfa()
  @SkipSubscription()
  @SkipIdempotency()
  @Throttle({ medium: { ttl: 10000, limit: 60 } })
  @ApiConsumes('application/json')
  @ApiOperation({ summary: 'Accept one signed Stripe platform callback' })
  @ApiOkResponse({ type: PlatformCallbackAckDto })
  @ApiServiceUnavailableResponse({ description: 'Retry later' })
  stripe(@Req() req: RawBodyRequest<Request>) {
    const signature = req.headers['stripe-signature'];
    return this.callbacks.receive(
      'stripe',
      rawBytes(req),
      typeof signature === 'string' ? signature : undefined,
    );
  }
}
