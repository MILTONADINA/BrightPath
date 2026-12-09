import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SettingsAuditLogsQueryDto } from './dto/settings-audit-logs-query.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { auditReadOrganizationScope } from '../audit/audit-school-scope.helper';
import {
  AuditDisclosureGuard,
  AuditDisclosureRoute,
} from '../audit/audit-disclosure.guard';

@ApiTags('Settings')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('settings')
@UseGuards(SupabaseGuard, RolesGuard)
export class SettingsAdminController {
  constructor(private readonly settingsService: SettingsService) {}

  // ========== TENANTS (for admin) ==========

  @Get('tenants')
  @ApiOperation({ summary: 'List all tenants' })
  @ApiResponse({ status: 200, description: 'List of tenants' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - platform admin only' })
  // Listing ALL tenants is a platform-operator action — a tenant ADMIN must not
  // see other tenants (matches the canonical platform-tenants.controller).
  @Roles(UserRole.PLATFORM_ADMIN)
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
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.findSecurityAuditLogs(
      tenantId,
      limit ? parseInt(limit, 10) : 100,
      auditReadOrganizationScope(req),
    );
  }

  @Get('audit-logs')
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({ route: 'GET /settings/audit-logs', scope: 'tenant' })
  @ApiOperation({ summary: 'Get audit logs' })
  @ApiResponse({ status: 200, description: 'List of audit logs' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  findAuditLogs(
    @Req() req: Request,
    @Query() query: SettingsAuditLogsQueryDto = {},
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.findAuditLogs(
      tenantId,
      query,
      auditReadOrganizationScope(req),
    );
  }

  // ========== ACADEMIC YEARS ==========

  @Get('academic-years')
  @ApiOperation({ summary: 'List academic years' })
  @ApiResponse({ status: 200, description: 'List of academic years' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  findAcademicYears(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.settingsService.findAcademicYears(tenantId);
  }
}
