import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { IncrementUsageDto } from './dto/billing.dto';
import { RoleScopedRequest } from '../auth/roles.guard';
import { tenantLocalMonthInstantBounds } from '../common/tenant-timezone.util';
import { requireTenantWideBillingAuthority } from './billing-tenant-wide.guard';
import {
  readBillingUsageSummary,
  readCurrentBillingUsage,
} from './billing-usage-query.helper';

/** Handles usage tracking endpoints. */
@ApiTags('Finance - Billing')
@ApiBearerAuth('supabase-jwt')
@Controller('billing')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingController {
  private readonly logger = new Logger(BillingController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get('usage/current')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get current usage for a feature' })
  @ApiResponse({ status: 200, description: 'Current usage value returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getCurrentUsage(
    @Request() req: RoleScopedRequest,
    @Query('featureKey') featureKey?: string,
  ) {
    const effectiveTenantId = requireTenantWideBillingAuthority(req);
    if (!featureKey) return { current_value: 0 };

    try {
      return {
        current_value: await readCurrentBillingUsage(
          this.prisma,
          effectiveTenantId,
          featureKey,
        ),
      };
    } catch (error) {
      this.logger.error(
        'getCurrentUsage failed',
        (error as Error)?.message || error,
      );
      throw new ServiceUnavailableException({
        code: 'USAGE_METER_UNAVAILABLE',
        message: 'Usage metering is temporarily unavailable',
      });
    }
  }

  @Post('usage/increment')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Increment a usage counter for a feature' })
  @ApiResponse({ status: 201, description: 'Usage counter incremented' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async incrementUsage(
    @Request() req: RoleScopedRequest,
    @Body() data: IncrementUsageDto,
  ) {
    // SECURITY (R6-05): tenant is derived SOLELY from the authenticated JWT.
    // The body `tenantId` is intentionally ignored — trusting it allowed a
    // tenant-scoped ADMIN to mass-assign a write into another tenant's
    // usage_counters (cross-tenant counter poisoning that gates billing/quota).
    const effectiveTenantId = requireTenantWideBillingAuthority(req);

    try {
      const { periodStart, periodEnd } = await tenantLocalMonthInstantBounds(
        this.prisma,
        effectiveTenantId,
      );
      await this.prisma.$executeRaw`
        INSERT INTO usage_counters (tenant_id, counter_key, current_value, period_start, period_end)
        VALUES (${effectiveTenantId}, ${data.featureKey}, ${data.increment},
                ${periodStart.toISOString()}, ${periodEnd.toISOString()})
        ON CONFLICT (tenant_id, counter_key, period_start)
        DO UPDATE SET current_value = usage_counters.current_value + ${data.increment}
      `;
      return { success: true };
    } catch (error) {
      this.logger.error(
        'incrementUsage failed',
        (error as Error)?.message || error,
      );
      // INV-TRUTH-001: a failed counter write is an error, never a 2xx success.
      throw new ServiceUnavailableException({
        code: 'USAGE_METER_UNAVAILABLE',
        message: 'Usage tracking is temporarily unavailable',
      });
    }
  }

  @Get('usage/summary')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get usage summary for the current tenant' })
  @ApiResponse({ status: 200, description: 'Usage summary returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getUsageSummary(@Request() req: RoleScopedRequest) {
    const effectiveTenantId = requireTenantWideBillingAuthority(req);

    try {
      const counters = await readBillingUsageSummary(
        this.prisma,
        effectiveTenantId,
      );
      return counters;
    } catch (error) {
      this.logger.error(
        'getUsageSummary failed',
        (error as Error)?.message || error,
      );
      throw new ServiceUnavailableException({
        code: 'USAGE_METER_UNAVAILABLE',
        message: 'Usage metering is temporarily unavailable',
      });
    }
  }
}
