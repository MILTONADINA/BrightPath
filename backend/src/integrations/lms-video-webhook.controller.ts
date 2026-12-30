import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiConsumes,
  ApiExtraModels,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator';
import { AllowWithoutMfa } from '../auth/allow-without-mfa.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import {
  LmsVideoWebhookAckDto,
  LmsVideoWebhookEventDto,
  LmsVideoWebhookRejectedDto,
} from './dto/lms-video-webhook.dto';
import {
  LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES,
  LmsVideoCallbackAccountThrottlerGuard,
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  exactRawBody,
  headerValue,
  parseTimestampSeconds,
} from './lms-video-webhook.helper';
import { LmsVideoWebhookService } from './lms-video-webhook.service';
import { ProviderReceiver } from '../common/machine-route.helper';

interface RawWebhookRequest {
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  rawBody?: unknown;
}

/**
 * Feature 72 FR-003 / US-72.3 - provider join/leave callbacks.
 *
 * No session, cookie, CSRF or BFF: the ONLY authentication is the provider
 * signature over the exact raw body with the per-account secret from custody.
 * `accountRef` is read raw (not through the ValidationPipe) so a malformed,
 * unknown or disabled reference answers the same 401 as a bad signature.
 * Rate limits (provisional, LB-34): per IP via the global throttler and per
 * account via LmsVideoCallbackAccountThrottlerGuard, both on the shared
 * Postgres throttler storage.
 */
@ApiTags('Integrations - Video')
@Controller('integrations/video/webhooks')
@ProviderReceiver()
export class LmsVideoWebhookController {
  constructor(private readonly webhooks: LmsVideoWebhookService) {}

  @Post(':accountRef')
  @HttpCode(HttpStatus.OK)
  @Public()
  @AllowWithoutMfa()
  @SkipSubscription()
  @SkipIdempotency()
  @UseGuards(LmsVideoCallbackAccountThrottlerGuard)
  @Throttle({
    short: { limit: 5, ttl: 1000 },
    medium: { limit: 30, ttl: 10000 },
    long: { limit: 120, ttl: 60000 },
  })
  @ApiOperation({
    summary: 'Receive a signed provider participation callback',
    description:
      'Stores minimized join/leave participation evidence. Never marks attendance. ' +
      'Idempotent by provider event id; a callback for an unreconciled session is held, not applied. ' +
      `Body is the exact signed bytes, at most ${LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES} bytes, ` +
      'read raw (never through the ValidationPipe) and validated as LmsVideoWebhookEventDto only after the signature verifies.',
  })
  @ApiParam({
    name: 'accountRef',
    description: 'Opaque provider-account reference (8-64 of A-Z a-z 0-9 _ -).',
  })
  @ApiHeader({
    name: SANDBOX_SIGNATURE_HEADER,
    required: true,
    description:
      'Sandbox adapter signature: v1=<hex HMAC-SHA256 of "<timestamp>.<raw body>">.',
  })
  @ApiHeader({
    name: SANDBOX_TIMESTAMP_HEADER,
    required: true,
    description:
      'Signed Unix timestamp (seconds); outside the tolerance window is rejected.',
  })
  @ApiConsumes('application/json')
  @ApiExtraModels(LmsVideoWebhookEventDto)
  @ApiOkResponse({
    type: LmsVideoWebhookAckDto,
    description: 'Accepted, replay (no new effect) or held.',
  })
  @ApiUnauthorizedResponse({
    type: LmsVideoWebhookRejectedDto,
    description:
      'Identical body for unknown/disabled account, bad signature, stale timestamp, invalid payload or wrong correlation.',
  })
  @ApiPayloadTooLargeResponse({
    description: 'Body exceeds the callback size cap.',
  })
  @ApiTooManyRequestsResponse({
    description: 'Per-IP or per-account callback rate limit.',
  })
  receive(
    @Param('accountRef') accountRef: string,
    @Req() req: RawWebhookRequest,
  ): Promise<LmsVideoWebhookAckDto> {
    return this.webhooks.receive({
      accountRef,
      rawBody: exactRawBody(req),
      signature: headerValue(req.headers, SANDBOX_SIGNATURE_HEADER),
      timestampSeconds: parseTimestampSeconds(
        headerValue(req.headers, SANDBOX_TIMESTAMP_HEADER),
      ),
    });
  }
}
