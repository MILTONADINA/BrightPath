import { Controller, HttpCode, Param, Post, Req, Res } from '@nestjs/common';
import {
  ApiConsumes,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { SkipThrottle } from '@nestjs/throttler';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AbuseBudgetService } from '../common/abuse-budget/abuse-budget.service';
import { ProviderCallbackService } from './provider-callback.service';
import { ProviderReceiver } from '../common/machine-route.helper';
import {
  ApiProviderObservabilityCallbackAckDto,
  ApiProviderObservabilityCallbackParamDto,
} from './dto/provider-callback.dto';

/**
 * Feature 55 US-55.1 / FR-003 - provider callback intake.
 *
 * No BrightPath user session: the provider authenticates with its signature
 * over the raw bytes (app-setup mounts a raw-body parser on this prefix only).
 * The route is deliberately NOT `@Public()`: public metadata is not an
 * authority, admission comes only from the closed catalogue, the migration-
 * controlled contract row and the signed profile (all disabled in R1).
 * Idempotency is the receipt's unique provider-event key, not the shared
 * Idempotency-Key cache, so the interceptor is skipped here.
 */
@ApiTags('Provider callbacks')
@Controller('integrations/callbacks')
@ProviderReceiver()
export class ProviderCallbackController {
  constructor(
    private readonly callbacks: ProviderCallbackService,
    private readonly budgets: AbuseBudgetService,
  ) {}

  @Post(':providerOperation')
  @HttpCode(200)
  @SkipSubscription()
  @SkipIdempotency()
  // The layered per-origin budget below replaces the legacy per-IP throttle.
  @SkipThrottle()
  @ApiOperation({
    summary: 'Receive a provider callback (provider-authenticated, raw body)',
    // No requestBody is published: the handler binds no @Body (INV-SEC-008);
    // it reads the raw request bytes, which this description states.
    description:
      'Consumes the raw request bytes (application/json as sent by the provider; never parsed or validated before the signature check). ' +
      'Verifies the provider signature over those raw bytes, records a durable receipt and only then acknowledges. Disabled unless the operation is admitted.',
  })
  @ApiConsumes('application/json')
  @ApiOkResponse({ type: ApiProviderObservabilityCallbackAckDto })
  @ApiUnauthorizedResponse({
    description: 'PROVIDER.CALLBACK.REJECTED (non-revealing)',
  })
  @ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' })
  @ApiTooManyRequestsResponse({ description: 'ABUSE.BUDGET.EXCEEDED' })
  @ApiServiceUnavailableResponse({
    description: 'PROVIDER.CALLBACK.UNAVAILABLE (retry)',
  })
  async receive(
    @Param() params: ApiProviderObservabilityCallbackParamDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<ApiProviderObservabilityCallbackAckDto> {
    // Code-level admission first: a disabled operation answers before any
    // database read or counter write (O-53-4).
    this.callbacks.assertCodeAdmitted(params.providerOperation);
    const budget = await this.budgets.reserve({
      operation: 'provider.callback',
      origin: req.ip ?? 'unknown',
    });
    if (!budget.allowed) {
      throw new DomainException(
        ErrorCode.ABUSE_BUDGET_EXCEEDED,
        'Too many requests',
      );
    }
    const ack = await this.callbacks.receive(
      params.providerOperation,
      req.body,
      req.headers,
    );
    res.status(ack.status);
    return ack.body as ApiProviderObservabilityCallbackAckDto;
  }
}
