import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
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
import { DataHealthService, HealthCheckResult } from './data-health.service';
import { DataHealthQueryDto } from './dto/auth-calendar-billing.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CrossTenantResourceTarget } from '../auth/cross-tenant-resource-target.decorator';

/**
 * Admin data-health report — per-check counts of data-quality issues for the
 * tenant (students without guardians, staff without departments, etc.).
 */
@ApiTags('Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('admin')
@UseGuards(SupabaseGuard, RolesGuard)
export class DataHealthController {
  constructor(private readonly dataHealthService: DataHealthService) {}

  @Get('data-health')
  @CrossTenantResourceTarget({ query: ['tenantId'] })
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
    @Req() req: RoleScopedRequest,
    @Query() query: DataHealthQueryDto,
  ): Promise<HealthCheckResult[]> {
    const tenantId = req.user.tenant_id ?? query.tenantId;
    if (!tenantId) {
      throw new BadRequestException(
        'A target tenant is required for platform data-health checks',
      );
    }
    const scope = req.user.tenant_id
      ? req.organizationScope
      : { tenantWide: true, organizationIds: [] };
    return this.dataHealthService.getDataHealth(tenantId, scope);
  }
}
