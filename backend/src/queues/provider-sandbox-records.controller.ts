import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { RequireWebhookCapability } from '../integrations/webhook-capability.guard';
import { WEBHOOK_ROUTE_GUARDS } from '../integrations/webhook-route-guards';
import { ProviderSandboxRecordsQueryDto } from './dto/provider-webhook-delivery.dto';
import { ProviderSandboxRecordPageView } from './dto/provider-webhook-delivery-response.dto';
import { ProviderSandboxRecorderService } from './provider-sandbox-recorder.service';

/**
 * Feature 76 FR-012: exposes each recorded sandbox denial and reconciliation
 * independently (read-only). Behind the webhook admission gate (FR-001).
 */
@ApiTags('Queues')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability grant required' })
@ApiNotFoundResponse({ description: 'Not admitted' })
@Controller('queues/provider-sandbox')
@UseGuards(...WEBHOOK_ROUTE_GUARDS)
export class ProviderSandboxRecordsController {
  constructor(private readonly recorder: ProviderSandboxRecorderService) {}

  @Get('records')
  @Roles(UserRole.ADMIN, UserRole.PLATFORM_ADMIN)
  @RequireWebhookCapability('webhook.history.read')
  @ApiOperation({ summary: 'Recorded sandbox case results (<= 100 per page)' })
  @ApiResponse({
    status: 200,
    type: ProviderSandboxRecordPageView,
    description: 'Expected and observed outcome per case',
  })
  list(@Query() query: ProviderSandboxRecordsQueryDto, @Req() req: Request) {
    return this.recorder.list(
      requireTenantId(req.user?.tenant_id),
      query.limit ?? 25,
      query.cursor,
    );
  }
}
