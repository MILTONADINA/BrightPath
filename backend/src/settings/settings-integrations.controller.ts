import { Controller, Get, Post, Body, UseGuards, Req } from '@nestjs/common';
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
  UpsertSmsSettingsDto,
  UpsertMpesaSettingsDto,
  UpsertWhatsappSettingsDto,
} from './dto/settings.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Public } from '../auth/public.decorator';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Settings')
@Controller('settings')
@UseGuards(SupabaseGuard, RolesGuard)
export class SettingsIntegrationsController {
  constructor(private readonly settingsService: SettingsService) {}

  // ========== SMS SETTINGS ==========

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Get('integrations/sms')
  @ApiOperation({ summary: 'Get SMS integration settings' })
  @ApiResponse({ status: 200, description: 'SMS settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findSmsSettings(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.findSmsSettings(tenantId);
  }

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Post('integrations/sms')
  @ApiOperation({ summary: 'Create or update SMS integration settings' })
  @ApiResponse({ status: 201, description: 'SMS settings saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertSmsSettings(@Body() data: UpsertSmsSettingsDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.upsertSmsSettings(tenantId, data);
  }

  // ========== MPESA SETTINGS ==========

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Get('integrations/mpesa')
  @ApiOperation({ summary: 'Get M-Pesa integration settings' })
  @ApiResponse({ status: 200, description: 'M-Pesa settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findMpesaSettings(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.findMpesaSettings(tenantId);
  }

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Post('integrations/mpesa')
  @ApiOperation({ summary: 'Create or update M-Pesa integration settings' })
  @ApiResponse({ status: 201, description: 'M-Pesa settings saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertMpesaSettings(
    @Body() data: UpsertMpesaSettingsDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.upsertMpesaSettings(tenantId, data);
  }

  // ========== WHATSAPP SETTINGS ==========

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Get('integrations/whatsapp')
  @ApiOperation({ summary: 'Get WhatsApp integration settings' })
  @ApiResponse({ status: 200, description: 'WhatsApp settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findWhatsappSettings(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.findWhatsappSettings(tenantId);
  }

  @ApiBearerAuth('supabase-jwt')
  @ApiUnauthorizedResponse({ description: 'Unauthorized' })
  @ApiForbiddenResponse({ description: 'Forbidden' })
  @Post('integrations/whatsapp')
  @ApiOperation({ summary: 'Create or update WhatsApp integration settings' })
  @ApiResponse({ status: 201, description: 'WhatsApp settings saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertWhatsappSettings(
    @Body() data: UpsertWhatsappSettingsDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.upsertWhatsappSettings(tenantId, data);
  }

  // ========== COUNTRY PRESETS ==========
  // NOTE: @Public() decorator bypasses authentication - countries are public lookup data
  // needed during onboarding before the user has been assigned any role
  @Public()
  @Get('countries')
  @ApiOperation({ summary: 'List all country presets (public)' })
  @ApiResponse({ status: 200, description: 'List of country presets' })
  findAllCountries() {
    return this.settingsService.findAllCountries();
  }
}
