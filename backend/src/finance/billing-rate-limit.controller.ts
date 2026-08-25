import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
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
import { CheckRateLimitDto, RecordUsageDto } from './dto/billing.dto';
import { RoleScopedRequest } from '../auth/roles.guard';
import { BillingRateLimitService } from './billing-rate-limit.service';
import { requireTenantWideBillingAuthority } from './billing-tenant-wide.guard';

/**
 * Billing Rate Limit Controller (split from BillingController)
 * Handles rate limit checks, usage recording, and usage stats.
 */
@ApiTags('Finance - Billing')
@ApiBearerAuth('supabase-jwt')
@Controller('billing')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingRateLimitController {
  constructor(private readonly rateLimitService: BillingRateLimitService) {}

  @Post('rate-limit/check')
  // SG-29/BDB-13: read-style POST (payload-carrying query) — 200, not 201.
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.OWNER)
  @ApiOperation({ summary: 'Check if an operation is within its rate limit' })
  @ApiResponse({ status: 200, description: 'Rate limit check result returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async checkRateLimit(
    @Request() req: RoleScopedRequest,
    @Body() data: CheckRateLimitDto,
  ) {
    return this.rateLimitService.checkRateLimit(
      requireTenantWideBillingAuthority(req),
      data,
    );
  }

  @Post('usage/record')
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @ApiOperation({ summary: 'Record usage after completing an operation' })
  @ApiResponse({ status: 201, description: 'Usage recorded' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async recordUsage(
    @Request() req: RoleScopedRequest,
    @Body() data: RecordUsageDto,
  ) {
    return this.rateLimitService.recordUsage(
      requireTenantWideBillingAuthority(req),
      data,
    );
  }

  @Get('usage/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Get usage statistics for an operation' })
  @ApiResponse({ status: 200, description: 'Usage stats returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getUsageStats(
    @Request() req: RoleScopedRequest,
    @Query('operation') operation?: string,
  ) {
    return this.rateLimitService.getUsageStats(
      requireTenantWideBillingAuthority(req),
      operation,
    );
  }
}
