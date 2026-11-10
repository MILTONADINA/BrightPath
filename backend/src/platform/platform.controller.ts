import {
  Controller,
  Get,
  Put,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiExcludeEndpoint } from '@nestjs/swagger';
import { Request } from 'express';
import { PlatformService } from './platform.service';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import { PlatformWebhookTestService } from './platform-webhook-test.service';
import { PlatformIntegrationHealthService } from './platform-integration-health.service';
import { PlatformPublicSettingsService } from './platform-public-settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { WebhookAdmissionGuard } from '../integrations/webhook-admission.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SavePlatformSettingDto } from './dto/save-platform-setting.dto';
import * as PlatformDocs from './platform-exact-money-response-docs.decorator';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformController {
  constructor(
    private readonly platformService: PlatformService,
    private readonly settingsJson: PlatformSettingsJsonService,
    private readonly webhookTest: PlatformWebhookTestService,
    private readonly integrationHealth: PlatformIntegrationHealthService,
    private readonly publicSettings: PlatformPublicSettingsService,
  ) {}

  // Public platform Stripe settings (publishable key only)
  @Get('stripe-settings')
  @ApiOperation({
    summary:
      'Get the platform SaaS-subscription Stripe publishable key (safe to expose)',
  })
  // @SkipRoles: the publishable key is public by design and the onboarding
  // tenant admin (not yet PLATFORM_ADMIN) needs it to initialise the card
  // payment flow. Never returns the secret key.
  @SkipRoles()
  getStripeSettings() {
    return this.publicSettings.getStripeSettings();
  }

  // Integration Health (real probe — no fabricated statuses)
  @Get('integrations/health')
  @ApiOperation({
    summary: 'Probe third-party integration health (real signals only)',
  })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getIntegrationHealth() {
    return this.integrationHealth.getHealth();
  }

  // Platform Settings (durable tenant-scoped key/value JSON store)
  @Get('settings/:key')
  @ApiOperation({ summary: 'Get a stored platform-settings value by key' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getSettingsValue(@Param('key') key: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? null;
    return this.settingsJson.getValue(tenantId, key);
  }

  @Put('settings/:key')
  @ApiOperation({ summary: 'Store a platform-settings value by key' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async saveSettingsValue(
    @Param('key') key: string,
    @Body() dto: SavePlatformSettingDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? null;
    return this.settingsJson.setValue(tenantId, key, dto.value);
  }

  @Post('webhooks/:id/test')
  @UseGuards(WebhookAdmissionGuard) // feature 76 FR-001: unadmitted, unadvertised
  @ApiExcludeEndpoint()
  @ApiOperation({
    summary:
      'Send a real signed test payload to a configured webhook and return its true status',
  })
  @Roles(UserRole.PLATFORM_ADMIN)
  async testWebhook(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? null;
    return this.webhookTest.testWebhook(tenantId, id);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get platform-wide statistics' })
  @PlatformDocs.ApiPlatformStatsResponse()
  // PLATFORM_ADMIN only: getPlatformStats returns cross-tenant global
  // aggregates. A tenant-scoped UserRole.ADMIN must not see platform-wide data.
  @Roles(UserRole.PLATFORM_ADMIN)
  async getPlatformStats() {
    return this.platformService.getPlatformStats();
  }

  @Get('revenue')
  @ApiOperation({ summary: 'Get platform revenue data' })
  @PlatformDocs.ApiPlatformRevenueResponse()
  @Roles(UserRole.PLATFORM_ADMIN)
  async getPlatformRevenue(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.platformService.getPlatformRevenue(startDate, endDate);
  }

  @Get('metrics')
  @ApiOperation({ summary: 'Get platform metrics' })
  @PlatformDocs.ApiPlatformMetricsResponse()
  // INV-AUTHZ-002: VENDOR is "platform vendor (metrics access, no school data)"
  // (app-roles.ts) and a PLATFORM_ADMIN can grant it via POST
  // /auth/roles-contexts, but its dashboard's only call was PLATFORM_ADMIN-only,
  // so /vendor/dashboard rendered "Failed to load metrics" for every holder.
  // These are cross-tenant platform aggregates with no per-school rows in them.
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.VENDOR)
  async getPlatformMetrics() {
    return this.platformService.getPlatformMetrics();
  }

  @Get('payment-issues')
  @ApiOperation({ summary: 'Get payment issues' })
  @PlatformDocs.ApiPlatformFailedPaymentsResponse()
  @Roles(UserRole.PLATFORM_ADMIN)
  async getPaymentIssues() {
    return this.platformService.getPaymentIssues();
  }

  @Get('quota-breaches')
  @ApiOperation({ summary: 'Get quota breaches' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getQuotaBreaches() {
    return this.platformService.getQuotaBreaches();
  }
}
