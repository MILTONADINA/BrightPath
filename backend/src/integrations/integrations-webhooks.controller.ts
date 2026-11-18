import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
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
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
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
@ApiNotFoundResponse({ description: 'Not admitted, or not found in this tenant and school' })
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
  @ApiOperation({ summary: 'Create a webhook in PENDING_VERIFICATION; returns the secret once' })
  @ApiResponse({ status: 201, type: WebhookSecretRevealDto })
  @ApiResponse({ status: 422, description: 'Destination not public or event type not approved' })
  create(@Body() dto: WebhookCreateSubscriptionDto, @Req() req: Request) {
    return this.subscriptions.create(requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub), dto);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.history.read')
  @ApiOperation({ summary: "Keyset page (<= 100) of a school's webhooks, redacted" })
  @ApiResponse({ status: 200, description: 'Redacted subscriptions and next_cursor' })
  list(@Query() query: WebhookListQueryDto, @Req() req: Request) {
    return this.subscriptions.list(requireTenantId(req.user?.tenant_id), query);
  }

  @Post(':id/verify')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.verify')
  @Throttle({ long: { limit: 5, ttl: 3_600_000 } })
  @ApiOperation({ summary: 'Run the destination verification ceremony' })
  @ApiResponse({ status: 201, description: 'Destination verified' })
  @ApiResponse({ status: 422, description: 'Verification failed (generic reason)' })
  verify(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: WebhookIntentDto, @Req() req: Request) {
    return this.keys.verify(requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub), id, dto);
  }

  @Post(':id/rotate-secret')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.rotate')
  @Throttle({ medium: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Rotate the signing secret; the new secret is returned once' })
  @ApiResponse({ status: 201, type: WebhookSecretRevealDto })
  rotate(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: WebhookIntentDto, @Req() req: Request) {
    return this.keys.rotate(requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub), id, dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.configure')
  @ApiOperation({ summary: 'Enable, disable or change allowed events (compare-and-set)' })
  @ApiResponse({ status: 200, description: 'Updated, redacted view' })
  @ApiResponse({ status: 409, description: 'Changed elsewhere, revoked, or intent reused' })
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: WebhookUpdateSubscriptionDto,
    @Req() req: Request,
  ) {
    return this.subscriptions.update(requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub), id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @RequireWebhookCapability('webhook.revoke')
  @ApiOperation({ summary: 'Revoke a webhook; pending deliveries stop before the next attempt' })
  @ApiResponse({ status: 200, description: 'Revoked with the count of cancelled deliveries' })
  revoke(@Param('id', new ParseUUIDPipe()) id: string, @Query() dto: WebhookIntentDto, @Req() req: Request) {
    return this.subscriptions.revoke(requireTenantId(req.user?.tenant_id), requireActorId(req.user?.sub), id, dto);
  }
}
