import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtension,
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
import { WEBHOOK_CAPABILITIES } from '../common/capabilities/webhook.capabilities';
import {
  WebhookCreateSubscriptionDto,
  WebhookIntentDto,
  WebhookListQueryDto,
  WebhookSecretRevealDto,
  WebhookUpdateSubscriptionDto,
} from './dto/webhook-subscription.dto';
import { IntegrationsWebhooksKeysService } from './integrations-webhooks-keys.service';
import { IntegrationsWebhooksService } from './integrations-webhooks.service';
import { RequireWebhookCapability } from './webhook-capability.guard';
import { WEBHOOK_ROUTE_GUARDS } from './webhook-route-guards';
import * as Docs from './integrations-webhooks.controller.swagger';
import * as routes from './integrations-webhooks.controller.routes';

/**
 * Feature 76 tenant webhook management (API Requirements). Behind the webhook
 * admission gate (FR-001): every route answers 404 RELEASE.OPERATION.DISABLED
 * until a profile admits BP-INT-WEBHOOK-001. Rate limits are provisional
 * planning values on the shared throttler tiers (LB-34 calibrates them).
 */
@ApiTags('Integrations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability grant required' })
@ApiNotFoundResponse(Docs.NOT_FOUND)
@ApiExtension('x-webhook-capabilities', [...WEBHOOK_CAPABILITIES])
@Controller('integrations/webhooks')
@UseGuards(...WEBHOOK_ROUTE_GUARDS)
export class IntegrationsWebhooksController {
  constructor(
    private readonly subscriptions: IntegrationsWebhooksService,
    private readonly keys: IntegrationsWebhooksKeysService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.configure')
  @Throttle({ medium: { limit: 10, ttl: 60_000 } })
  @ApiOperation(Docs.CREATE_OPERATION)
  @ApiResponse({ status: 201, type: WebhookSecretRevealDto })
  @ApiResponse(Docs.CREATE_422)
  create(@Body() dto: WebhookCreateSubscriptionDto, @Req() req: Request) {
    return routes.create(this.subscriptions, dto, req);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.history.read')
  @ApiOperation(Docs.LIST_OPERATION)
  @ApiResponse(Docs.LIST_200)
  list(@Query() query: WebhookListQueryDto, @Req() req: Request) {
    return routes.list(this.subscriptions, query, req);
  }

  @Post(':id/verify')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.verify')
  @Throttle({ long: { limit: 5, ttl: 3_600_000 } })
  @ApiOperation({ summary: 'Run the destination verification ceremony' })
  @ApiResponse({ status: 201, description: 'Destination verified' })
  @ApiResponse(Docs.VERIFY_422)
  verify(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: WebhookIntentDto,
    @Req() req: Request,
  ) {
    return routes.verify(this.keys, id, dto, req);
  }

  @Post(':id/rotate-secret')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.rotate')
  @Throttle({ medium: { limit: 5, ttl: 60_000 } })
  @ApiOperation(Docs.ROTATE_OPERATION)
  @ApiResponse({ status: 201, type: WebhookSecretRevealDto })
  rotate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: WebhookIntentDto,
    @Req() req: Request,
  ) {
    return routes.rotate(this.keys, id, dto, req);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.configure')
  @ApiOperation(Docs.UPDATE_OPERATION)
  @ApiResponse({ status: 200, description: 'Updated, redacted view' })
  @ApiResponse(Docs.UPDATE_409)
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: WebhookUpdateSubscriptionDto,
    @Req() req: Request,
  ) {
    return routes.update(this.subscriptions, id, dto, req);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.revoke')
  @ApiOperation(Docs.REVOKE_OPERATION)
  @ApiResponse(Docs.REVOKE_200)
  revoke(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() dto: WebhookIntentDto,
    @Req() req: Request,
  ) {
    return routes.revoke(this.subscriptions, id, dto, req);
  }
}
