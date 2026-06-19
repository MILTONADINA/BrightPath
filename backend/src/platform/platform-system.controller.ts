import {
  Controller,
  Get,
  Put,
  Patch,
  Body,
  Param,
  Query,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SaveMaintenanceConfigDto } from './dto/save-maintenance-config.dto';
import { SaveApiKeysDto } from './dto/save-api-keys.dto';
import { UpdateRateLimitConfigDto } from './dto/update-rate-limit-config.dto';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformSystemController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('maintenance')
  @ApiOperation({ summary: 'Get maintenance configuration' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getMaintenanceConfig() {
    return this.platformService.getMaintenanceConfig();
  }

  @Put('maintenance')
  @ApiOperation({ summary: 'Save maintenance configuration' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async saveMaintenanceConfig(@Body() dto: SaveMaintenanceConfigDto) {
    return this.platformService.saveMaintenanceConfig(
      dto as unknown as Record<string, unknown>,
    );
  }

  @Get('api-keys')
  @ApiOperation({ summary: 'Get API keys' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getApiKeys() {
    return this.platformService.getApiKeys();
  }

  @Put('api-keys')
  @ApiOperation({ summary: 'Save API keys' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async saveApiKeys(@Body() dto: SaveApiKeysDto) {
    return this.platformService.saveApiKeys(
      dto.keys as unknown as Array<Record<string, unknown>>,
    );
  }

  @Get('rate-limits')
  @ApiOperation({ summary: 'Get rate limit configurations' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getRateLimitConfigs() {
    return this.platformService.getRateLimitConfigs();
  }

  @Patch('rate-limits/:id')
  @ApiOperation({ summary: 'Update a single rate limit configuration' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async updateRateLimitConfig(
    @Param('id') id: string,
    @Body() dto: UpdateRateLimitConfigDto,
  ) {
    const updated = await this.platformService.updateRateLimitConfig(
      id,
      dto as unknown as Record<string, unknown>,
    );
    if (!updated) {
      throw new NotFoundException('Rate limit config not found');
    }
    return updated;
  }

  @Get('system/health')
  @ApiOperation({ summary: 'Get system health status' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getSystemHealth() {
    return this.platformService.getSystemHealth();
  }

  @Get('system/activity')
  @ApiOperation({ summary: 'Get live activity feed' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getLiveActivityFeed(@Query('limit') limit = 50) {
    return this.platformService.getLiveActivityFeed(limit);
  }

  @Get('deployments')
  @ApiOperation({ summary: 'Get deployment status and history' })
  @Roles(UserRole.PLATFORM_ADMIN)
  getDeployments() {
    return [
      {
        id: 'current',
        version: '2.8.4',
        environment: 'production',
        status: 'deployed',
        deployed_at: new Date(
          Date.now() - 7 * 24 * 60 * 60 * 1000,
        ).toISOString(),
        waves: [
          { name: 'Beta Group', progress: 100, status: 'complete' },
          { name: 'Early Adopters', progress: 100, status: 'complete' },
          { name: 'General Release', progress: 85, status: 'in_progress' },
        ],
        release_notes: 'Performance improvements and bug fixes',
      },
      {
        id: 'previous',
        version: '2.8.3',
        environment: 'production',
        status: 'superseded',
        deployed_at: new Date(
          Date.now() - 14 * 24 * 60 * 60 * 1000,
        ).toISOString(),
        waves: [
          { name: 'Beta Group', progress: 100, status: 'complete' },
          { name: 'Early Adopters', progress: 100, status: 'complete' },
          { name: 'General Release', progress: 100, status: 'complete' },
        ],
        release_notes: 'New dashboard features and UI updates',
      },
      {
        id: 'staging',
        version: '2.9.0-beta.1',
        environment: 'staging',
        status: 'testing',
        deployed_at: new Date().toISOString(),
        waves: [],
        release_notes: 'Upcoming features for v2.9',
      },
    ];
  }
}
