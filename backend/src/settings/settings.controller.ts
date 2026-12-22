import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SettingsService } from './settings.service';
import {
  UpsertAISettingsDto,
  UpdateAISettingsDetailedDto,
  UpsertAdmissionNumberSettingsDto,
} from './dto/settings.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { OrganizationTenantRootGuard } from '../organization/organization-tenant-root.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Settings')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('settings')
@UseGuards(SupabaseGuard, RolesGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  // ========== AI SETTINGS ==========

  @Get('ai')
  @ApiOperation({ summary: 'Get AI settings' })
  @ApiResponse({ status: 200, description: 'AI settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findAISettings(@Req() req: Request, @Query('feature') feature?: string) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.findAISettings(tenantId, feature);
  }

  @Post('ai')
  @UseGuards(OrganizationTenantRootGuard)
  @ApiOperation({ summary: 'Create or update AI settings' })
  @ApiResponse({ status: 201, description: 'AI settings saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertAISettings(@Body() data: UpsertAISettingsDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.upsertAISettings(tenantId, data.feature_key, {
      is_enabled: data.is_enabled,
      provider: data.provider,
      model: data.model,
      settings: data.settings,
      usage_limits: data.usage_limits,
    });
  }

  // ========== DETAILED AI SETTINGS ==========

  @Get('ai/detailed')
  @ApiOperation({ summary: 'Get detailed AI feature settings' })
  @ApiResponse({ status: 200, description: 'Detailed AI settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findAISettingsDetailed(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.findAISettingsDetailed(tenantId);
  }

  @Patch('ai/detailed')
  @UseGuards(OrganizationTenantRootGuard)
  @ApiOperation({ summary: 'Update detailed AI feature settings' })
  @ApiResponse({ status: 200, description: 'Detailed AI settings updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateAISettingsDetailed(
    @Body() data: UpdateAISettingsDetailedDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.updateAISettingsDetailed(
      tenantId,
      data as unknown as Record<string, unknown>,
    );
  }

  // ========== ADMISSION NUMBER SETTINGS ==========

  @Get('admission-numbers')
  @ApiOperation({ summary: 'Get admission number settings' })
  @ApiResponse({
    status: 200,
    description: 'Admission number settings returned',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findAdmissionNumberSettings(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.findAdmissionNumberSettings(tenantId);
  }

  @Post('admission-numbers')
  @UseGuards(OrganizationTenantRootGuard)
  @ApiOperation({ summary: 'Create or update admission number settings' })
  @ApiResponse({ status: 201, description: 'Admission number settings saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertAdmissionNumberSettings(
    @Body() data: UpsertAdmissionNumberSettingsDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.upsertAdmissionNumberSettings(tenantId, data);
  }

  @Get('admission-numbers/next')
  @UseGuards(OrganizationTenantRootGuard)
  @ApiOperation({ summary: 'Get the next admission number' })
  @ApiResponse({ status: 200, description: 'Next admission number returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  getNextAdmissionNumber(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.getNextAdmissionNumber(tenantId);
  }
}
