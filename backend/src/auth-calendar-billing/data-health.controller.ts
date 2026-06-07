import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { DataHealthService, HealthCheckResult } from './data-health.service';
import { DataHealthQueryDto } from './dto/auth-calendar-billing.dto';

/**
 * Admin data-health report — per-check counts of data-quality issues for the
 * tenant (students without guardians, staff without departments, etc.).
 */
@ApiTags('Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('admin')
@UseGuards(SupabaseGuard, RolesGuard)
export class DataHealthController {
  constructor(
    private readonly authService: AuthCalendarBillingService,
    private readonly dataHealthService: DataHealthService,
  ) {}

  @Get('data-health')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.PLATFORM_ADMIN,
  )
  @ApiOperation({ summary: 'Get data-health check counts for the tenant' })
  @ApiResponse({ status: 200, description: 'Data-health results returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  async getDataHealth(
    @CurrentUser() user: { sub: string },
    @Query() _query: DataHealthQueryDto,
  ): Promise<HealthCheckResult[]> {
    const tenantId = await this.authService.getTenantId(user.sub);
    return this.dataHealthService.getDataHealth(tenantId);
  }
}
