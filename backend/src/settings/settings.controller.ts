import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { SettingsService } from './settings.service';
import {
  UpsertAISettingsDto,
  UpsertAdmissionNumberSettingsDto,
  UpsertSmsSettingsDto,
  UpsertMpesaSettingsDto,
  UpsertWhatsappSettingsDto,
} from './dto/settings.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Public } from '../auth/public.decorator';

@ApiTags('Settings')
@ApiBearerAuth('supabase-jwt')
@Controller('settings')
@UseGuards(SupabaseGuard, RolesGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  // ========== AI SETTINGS ==========

  @ApiOperation({ summary: 'Get AI settings' })
  @ApiResponse({ status: 200, description: 'Get AI settings' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('ai')
  @ApiOperation({ summary: 'Get AI settings' })
  @ApiResponse({ status: 200, description: 'AI settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findAISettings(@Req() req: Request, @Query('feature') feature?: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findAISettings(tenantId, feature);
  }

  @Post('ai')
  @ApiOperation({ summary: 'Create or update AI settings' })
  @ApiResponse({ status: 201, description: 'AI settings saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertAISettings(
    @Body() data: UpsertAISettingsDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.upsertAISettings(tenantId, data.feature_key, {
      is_enabled: data.is_enabled,
      provider: data.provider,
      model: data.model,
      settings: data.settings,
      usage_limits: data.usage_limits,
    });
  }

  // ========== ADMISSION NUMBER SETTINGS ==========

  @Get('admission-numbers')
  @ApiOperation({ summary: 'Get admission number settings' })
  @ApiResponse({ status: 200, description: 'Admission number settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findAdmissionNumberSettings(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findAdmissionNumberSettings(tenantId);
  }

  @Post('admission-numbers')
  @ApiOperation({ summary: 'Create or update admission number settings' })
  @ApiResponse({ status: 201, description: 'Admission number settings saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertAdmissionNumberSettings(
    @Body() data: UpsertAdmissionNumberSettingsDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.upsertAdmissionNumberSettings(tenantId, data);
  }

  @Get('admission-numbers/next')
  @ApiOperation({ summary: 'Get the next admission number' })
  @ApiResponse({ status: 200, description: 'Next admission number returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  getNextAdmissionNumber(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.getNextAdmissionNumber(tenantId);
  }

  // ========== TENANTS (for admin) ==========

  @Get('tenants')
  @ApiOperation({ summary: 'List all tenants' })
  @ApiResponse({ status: 200, description: 'List of tenants' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @Roles(UserRole.ADMIN)
  findAllTenants() {
    return this.settingsService.findAllTenants();
  }

  // ========== AUDIT LOGS ==========

  @Get('security-logs')
  @ApiOperation({ summary: 'Get security audit logs' })
  @ApiResponse({ status: 200, description: 'List of security audit logs' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findSecurityLogs(@Req() req: Request, @Query('limit') limit?: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findSecurityAuditLogs(
      tenantId,
      limit ? parseInt(limit, 10) : 100,
    );
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Get audit logs' })
  @ApiResponse({ status: 200, description: 'List of audit logs' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findAuditLogs(@Req() req: Request, @Query('limit') limit?: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findAuditLogs(
      tenantId,
      limit ? parseInt(limit, 10) : 100,
    );
  }

  // ========== ACADEMIC YEARS ==========

  @Get('academic-years')
  @ApiOperation({ summary: 'List academic years' })
  @ApiResponse({ status: 200, description: 'List of academic years' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAcademicYears(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findAcademicYears(tenantId);
  }

  // ========== SMS SETTINGS ==========

  @Get('integrations/sms')
  @ApiOperation({ summary: 'Get SMS integration settings' })
  @ApiResponse({ status: 200, description: 'SMS settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findSmsSettings(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findSmsSettings(tenantId);
  }

  @Post('integrations/sms')
  @ApiOperation({ summary: 'Create or update SMS integration settings' })
  @ApiResponse({ status: 201, description: 'SMS settings saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertSmsSettings(
    @Body() data: UpsertSmsSettingsDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.upsertSmsSettings(tenantId, data);
  }

  // ========== MPESA SETTINGS ==========

  @Get('integrations/mpesa')
  @ApiOperation({ summary: 'Get M-Pesa integration settings' })
  @ApiResponse({ status: 200, description: 'M-Pesa settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findMpesaSettings(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findMpesaSettings(tenantId);
  }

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
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.upsertMpesaSettings(tenantId, data);
  }

  // ========== WHATSAPP SETTINGS ==========

  @Get('integrations/whatsapp')
  @ApiOperation({ summary: 'Get WhatsApp integration settings' })
  @ApiResponse({ status: 200, description: 'WhatsApp settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findWhatsappSettings(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findWhatsappSettings(tenantId);
  }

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
    const tenantId = req.user?.tenant_id ?? '';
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
