import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesOrPlatformOperator } from './platform-operator-grant.guard';
import {
  AuditDisclosureGuard,
  AuditDisclosureRoute,
} from '../audit/audit-disclosure.guard';
import { SurfaceContractsSystemHealthResponseDto } from './dto/release-readiness.dto';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformSystemController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('api-keys')
  @ApiOperation({
    summary: 'List legacy platform API-key metadata (read only)',
  })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getApiKeys() {
    return this.platformService.getApiKeys();
  }

  @Get('system/health')
  @ApiOperation({ summary: 'Get system health status' })
  @ApiOkResponse({ type: SurfaceContractsSystemHealthResponseDto })
  @RolesOrPlatformOperator()
  getSystemHealth() {
    return this.platformService.getSystemHealth();
  }

  @Get('system/activity')
  @ApiOperation({ summary: 'Get live activity feed' })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    minimum: 1,
    maximum: 100,
  })
  @ApiResponse({
    status: 200,
    description: 'Authoritative audit facts only, at most 100',
  })
  // Feature 37 FR-002: operator route denied (empty role set) until a
  // control-plane classification admits it; feature 78 guards stay attached.
  @Roles()
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({
    route: 'GET /platform/system/activity',
    scope: 'platform',
  })
  async getLiveActivityFeed(@Query('limit') limit = 50) {
    return this.platformService.getLiveActivityFeed(limit);
  }
}
