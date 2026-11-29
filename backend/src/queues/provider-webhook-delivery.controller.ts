import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { RequireWebhookCapability } from '../integrations/webhook-capability.guard';
import { WEBHOOK_ROUTE_GUARDS } from '../integrations/webhook-route-guards';
import {
  WebhookDeliveryHistoryQueryDto,
  WebhookReplayDeliveriesDto,
} from './dto/provider-webhook-delivery.dto';
import {
  WebhookDeliveryHistoryPageView,
  WebhookDeliveryReplayView,
} from './dto/provider-webhook-delivery-response.dto';
import { ProviderWebhookDeliveryService } from './provider-webhook-delivery.service';

/**
 * Feature 76 delivery history (FR-013) and replay (FR-006). Replay is its own
 * capability, separate from configure. Behind the webhook admission gate.
 */
@ApiTags('Integrations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability grant required' })
@ApiNotFoundResponse({
  description: 'Not admitted, or not found in this tenant and school',
})
@Controller('integrations/webhooks')
@UseGuards(...WEBHOOK_ROUTE_GUARDS)
export class ProviderWebhookDeliveryController {
  constructor(private readonly deliveries: ProviderWebhookDeliveryService) {}

  @Get(':id/deliveries')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.history.read')
  @ApiOperation({
    summary: 'Redacted delivery history of one webhook (<= 100 per page)',
  })
  @ApiResponse({
    status: 200,
    type: WebhookDeliveryHistoryPageView,
    description: 'History rows and next_cursor; no payloads or secrets',
  })
  history(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: WebhookDeliveryHistoryQueryDto,
    @Req() req: Request,
  ) {
    return this.deliveries.history(
      requireTenantId(req.user?.tenant_id),
      id,
      query,
    );
  }

  @Post(':id/deliveries/replay')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.replay')
  @Throttle({ medium: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Re-enqueue up to 100 FAILED deliveries under their original identity',
  })
  @ApiResponse({
    status: 201,
    type: WebhookDeliveryReplayView,
    description: 'Count of deliveries re-enqueued',
  })
  @ApiResponse({
    status: 409,
    description: 'Webhook not active, or intent reused',
  })
  @ApiResponse({ status: 422, description: 'Destination no longer public' })
  replay(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: WebhookReplayDeliveriesDto,
    @Req() req: Request,
  ) {
    return this.deliveries.replay(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
      dto,
    );
  }
}
