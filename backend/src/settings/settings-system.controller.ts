import {
  Controller,
  Post,
  Patch,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { SettingsSystemService } from './settings-system.service';
import { UpsertSystemSettingDto } from './dto/system-setting.dto';
import { UpdateTenantLocalizationDto } from './dto/update-tenant-localization.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

type AuthedReq = Request & { user?: { sub?: string; tenant_id?: string } };

/**
 * System-settings + own-tenant localization writes. Shares the
 * @Controller('settings') prefix with SettingsController. tenant_id always
 * comes from the JWT, so a caller can only ever write to its own tenant.
 */
@ApiTags('Settings')
@ApiBearerAuth('supabase-jwt')
@Controller('settings')
@UseGuards(SupabaseGuard, RolesGuard)
export class SettingsSystemController {
  constructor(private readonly systemService: SettingsSystemService) {}

  @Post('system')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Upsert a tenant system setting' })
  upsertSystem(@Body() dto: UpsertSystemSettingDto, @Req() req: AuthedReq) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.systemService.upsertSystemSetting(
      tenantId,
      dto.setting_key,
      dto.setting_value,
      dto.category ?? 'general',
      req.user?.sub,
    );
  }

  @Patch('tenants')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: "Update the caller's tenant localization settings" })
  updateTenant(
    @Body() dto: UpdateTenantLocalizationDto,
    @Req() req: AuthedReq,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.systemService.updateLocalization(tenantId, dto);
  }
}
