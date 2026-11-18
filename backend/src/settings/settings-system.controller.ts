import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SettingsSystemService } from './settings-system.service';
import { UpsertSystemSettingDto } from './dto/system-setting.dto';
import { UpdateTenantLocalizationDto } from './dto/update-tenant-localization.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { OrganizationTenantRootGuard } from '../organization/organization-tenant-root.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

type AuthedReq = Request & { user?: { sub?: string; tenant_id?: string } };

/**
 * System-settings + own-tenant localization writes. Shares the
 * @Controller('settings') prefix with SettingsController. tenant_id always
 * comes from the JWT, so a caller can only ever write to its own tenant.
 */
@ApiTags('Settings')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('settings')
@UseGuards(SupabaseGuard, RolesGuard)
export class SettingsSystemController {
  constructor(private readonly systemService: SettingsSystemService) {}

  /**
   * Read one setting back. Without this the write side was a sink: the Backup
   * card's frequency select always reopened on its hardcoded default, so a
   * tenant that had chosen Daily was shown Weekly forever.
   */
  @Get('system/:key')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Read one tenant system setting' })
  getSystem(
    @Param('key') key: string,
    @Req() req: AuthedReq,
    @Query('category') category?: string,
  ) {
    // tenant_id comes from the JWT, never the request — a caller can only read
    // its own tenant's settings.
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.systemService.getSystemSetting(
      tenantId,
      key,
      category ?? 'general',
    );
  }

  @Post('system')
  @UseGuards(OrganizationTenantRootGuard)
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Upsert a tenant system setting' })
  upsertSystem(@Body() dto: UpsertSystemSettingDto, @Req() req: AuthedReq) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.systemService.upsertSystemSetting(
      tenantId,
      dto.setting_key,
      dto.setting_value,
      dto.category ?? 'general',
      requireActorId(req.user?.sub),
    );
  }

  @Patch('tenants')
  @UseGuards(OrganizationTenantRootGuard)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: "Update the caller's tenant localization settings" })
  updateTenant(
    @Body() dto: UpdateTenantLocalizationDto,
    @Req() req: AuthedReq,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.systemService.updateLocalization(tenantId, dto);
  }
}
