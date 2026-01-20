import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express';
import { SettingsService } from './settings.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Public } from '../auth/public.decorator';

@Controller('settings')
@UseGuards(SupabaseGuard, RolesGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  // ========== AI SETTINGS ==========

  @Get('ai')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findAISettings(@Req() req: Request, @Query('feature') feature?: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findAISettings(tenantId, feature);
  }

  @Post('ai')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertAISettings(
    @Body()
    data: {
      feature_key: string;
      is_enabled?: boolean;
      provider?: string;
      model?: string;
      settings?: object;
      usage_limits?: object;
    },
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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findAdmissionNumberSettings(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findAdmissionNumberSettings(tenantId);
  }

  @Post('admission-numbers')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertAdmissionNumberSettings(
    @Body()
    data: {
      prefix?: string;
      suffix?: string;
      start_number?: number;
      current_number?: number;
      padding?: number;
      format?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.upsertAdmissionNumberSettings(tenantId, data);
  }

  @Get('admission-numbers/next')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  getNextAdmissionNumber(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.getNextAdmissionNumber(tenantId);
  }

  // ========== TENANTS (for admin) ==========

  @Get('tenants')
  @Roles(UserRole.ADMIN)
  findAllTenants() {
    return this.settingsService.findAllTenants();
  }

  // ========== AUDIT LOGS ==========

  @Get('security-logs')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findSecurityLogs(@Req() req: Request, @Query('limit') limit?: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findSecurityAuditLogs(
      tenantId,
      limit ? parseInt(limit, 10) : 100,
    );
  }

  @Get('audit-logs')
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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAcademicYears(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findAcademicYears(tenantId);
  }

  // ========== SMS SETTINGS ==========

  @Get('integrations/sms')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findSmsSettings(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findSmsSettings(tenantId);
  }

  @Post('integrations/sms')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertSmsSettings(
    @Body()
    data: {
      provider: string;
      api_key?: string;
      sender_id?: string;
      is_active?: boolean;
      daily_limit?: number;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.upsertSmsSettings(tenantId, data);
  }

  // ========== MPESA SETTINGS ==========

  @Get('integrations/mpesa')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findMpesaSettings(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findMpesaSettings(tenantId);
  }

  @Post('integrations/mpesa')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertMpesaSettings(
    @Body()
    data: {
      consumer_key: string;
      consumer_secret: string;
      passkey?: string;
      environment?: string;
      shortcode?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.upsertMpesaSettings(tenantId, data);
  }

  // ========== WHATSAPP SETTINGS ==========

  @Get('integrations/whatsapp')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findWhatsappSettings(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.settingsService.findWhatsappSettings(tenantId);
  }

  @Post('integrations/whatsapp')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  upsertWhatsappSettings(
    @Body()
    data: {
      provider?: string;
      api_key?: string;
      phone_number_id?: string;
      business_account_id?: string;
      is_active?: boolean;
    },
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
  findAllCountries() {
    return this.settingsService.findAllCountries();
  }
}
