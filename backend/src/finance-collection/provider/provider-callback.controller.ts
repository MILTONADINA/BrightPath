import {
  Controller,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
  type RawBodyRequest,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AllowWithoutMfa } from '../../auth/allow-without-mfa.decorator';
import { Public } from '../../auth/public.decorator';
import { SkipSubscription } from '../../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../../common/skip-idempotency.decorator';
import {
  FinanceCollectionProviderCallbackAckDto,
  FinanceCollectionProviderCallbackParamDto,
} from './dto/finance-collection-provider.dto';
import { ProviderCallbackService } from './provider-callback.service';
import { FinanceCollectionOperationContractGuard } from '../contracts/finance-collection-operation-contract.guard';
import { ProviderReceiver } from '../../common/machine-route.helper';

const ACK: FinanceCollectionProviderCallbackAckDto = { received: true };

/**
 * FR-023 / US-19.7 provider callback intake. No user session: authenticity is
 * a signature over the exact raw bytes verified by the admitted operation's
 * adapter. Replay safety is the evidence table's unique provider event id, so
 * the shared IdempotencyInterceptor is skipped (it keys on a client header a
 * provider does not send and would share one anonymous namespace). The answer
 * is the same generic acknowledgement whether evidence was accepted, rejected,
 * a duplicate or for an unadmitted operation; it never states why.
 */
@ApiTags('Finance')
@Controller('payments/providers')
@ProviderReceiver('provider-ack')
@UseGuards(FinanceCollectionOperationContractGuard)
export class PaymentProviderCallbackController {
  constructor(private readonly callbacks: ProviderCallbackService) {}

  @Post(':operationId/callbacks')
  @HttpCode(200)
  @Public()
  @AllowWithoutMfa()
  @SkipSubscription()
  @SkipIdempotency()
  @Throttle({ medium: { ttl: 10000, limit: 60 } })
  @ApiConsumes('application/json', 'application/octet-stream')
  @ApiOperation({
    summary:
      'Accept one signed provider callback as evidence (never settlement by itself)',
  })
  @ApiResponse({ status: 200, type: FinanceCollectionProviderCallbackAckDto })
  @ApiServiceUnavailableResponse({ description: 'Retry later (internal)' })
  async receive(
    @Param() params: FinanceCollectionProviderCallbackParamDto,
    @Req() req: RawBodyRequest<Request>,
  ): Promise<FinanceCollectionProviderCallbackAckDto> {
    // The exact bytes: a route-scoped express.raw parser yields a Buffer
    // body; otherwise Nest's rawBody capture. Parsed JSON is never accepted.
    const raw: unknown = Buffer.isBuffer(req.body) ? req.body : req.rawBody;
    await this.callbacks.receive(params.operationId, raw, req.headers);
    return ACK;
  }
}
